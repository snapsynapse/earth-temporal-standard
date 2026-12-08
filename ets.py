"""Earth Temporal Standard (ETS) reference converter.

ETS extends the base-60 ladder of seconds, minutes and hours upward:

    place  unit        size
    SS     second      1 s
    MM     minute      60 s
    HH     hour        60 min
    CC     cyclet      60 h        (2.5 days)
    TT     tempora     60 cyclets  (150 days)
    GG     generation  60 tempora  (9,000 days, about 24.6 years)

Higher places continue at x60 and are unnamed.

An ETS value is a signed count of whole seconds written in base 60, most
significant place first, two digits per place, colon separated. A value is
either a duration (the difference between two instants) or a timestamp
(a duration measured from a fixed epoch).

Default epoch: 1970-01-01T00:00:00Z (the POSIX/Unix epoch). Timestamps are
computed on the POSIX time scale, which ignores leap seconds. This is a
deliberate default for interoperability, not a settled part of the
standard; see OPEN QUESTIONS in README.md.

Standard library only. Python 3.9+.
"""

from __future__ import annotations

import argparse
import re
import sys
from datetime import datetime, timedelta, timezone

PLACE_NAMES = ["second", "minute", "hour", "cyclet", "tempora", "generation"]
PLACE_CODES = ["SS", "MM", "HH", "CC", "TT", "GG"]

SECOND = 1
MINUTE = 60
HOUR = 60 * MINUTE
CYCLET = 60 * HOUR
TEMPORA = 60 * CYCLET
GENERATION = 60 * TEMPORA

UNIX_EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)

_ETS_RE = re.compile(r"^\s*([+-]?)(\d+(?::\d+)*)\s*$")


def to_digits(seconds: int) -> list[int]:
    """Base-60 digits of abs(seconds), least significant first."""
    n = abs(int(seconds))
    digits = []
    while True:
        n, d = divmod(n, 60)
        digits.append(d)
        if n == 0:
            break
    return digits


def format_ets(seconds: int, places: int | None = None) -> str:
    """Format a signed second count as an ETS string.

    places: minimum number of places to show (default 5, TT:CC:HH:MM:SS).
    More places are added automatically when the value needs them.
    """
    if isinstance(seconds, float) and not seconds.is_integer():
        raise ValueError("ETS values are whole seconds; round first")
    seconds = int(seconds)
    if places is None:
        places = 5
    digits = to_digits(seconds)
    digits += [0] * (places - len(digits))
    body = ":".join(f"{d:02d}" for d in reversed(digits))
    return ("-" if seconds < 0 else "") + body


def parse_ets(text: str) -> int:
    """Parse an ETS string into a signed second count.

    Every place must be 0-59. The rightmost place is seconds.
    """
    m = _ETS_RE.match(text)
    if not m:
        raise ValueError(f"not an ETS value: {text!r}")
    sign, body = m.groups()
    total = 0
    for part in body.split(":"):
        d = int(part)
        if d > 59:
            raise ValueError(f"place value {d} out of range 0-59 in {text!r}")
        total = total * 60 + d
    return -total if sign == "-" else total


def _aware(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        raise ValueError("datetime must be timezone-aware (use UTC or an offset)")
    return dt


def duration(start: datetime, end: datetime) -> int:
    """Signed whole seconds from start to end."""
    delta = _aware(end) - _aware(start)
    if delta.microseconds:
        raise ValueError("ETS values are whole seconds")
    return delta.days * 86400 + delta.seconds


def to_ets(dt: datetime, epoch: datetime = UNIX_EPOCH, places: int = 6) -> str:
    """Timestamp: ETS value of dt measured from epoch."""
    return format_ets(duration(epoch, dt), places)


def from_ets(text: str, epoch: datetime = UNIX_EPOCH) -> datetime:
    """Inverse of to_ets."""
    return _aware(epoch) + timedelta(seconds=parse_ets(text))


def explain(seconds: int) -> str:
    """Human-readable breakdown by named place."""
    digits = to_digits(seconds)
    parts = []
    for i in reversed(range(len(digits))):
        if digits[i] == 0:
            continue
        name = PLACE_NAMES[i] if i < len(PLACE_NAMES) else f"60^{i}s"
        plural = "" if digits[i] == 1 or i >= len(PLACE_NAMES) else "s"
        if name == "tempora":
            plural = ""
        parts.append(f"{digits[i]} {name}{plural}")
    sign = "minus " if seconds < 0 else ""
    days = abs(seconds) / 86400
    return f"{sign}{', '.join(parts) or '0 seconds'} ({days:,.4f} days)"


def _parse_dt(text: str) -> datetime:
    if text.lower() == "now":
        return datetime.now(timezone.utc).replace(microsecond=0)
    dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        prog="ets",
        description="Earth Temporal Standard converter. Datetimes are ISO 8601; "
        "a datetime without an offset is read as UTC.",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("encode", help="datetime -> ETS timestamp")
    a.add_argument("when")
    a.add_argument("--epoch", default="1970-01-01T00:00:00Z")
    a.add_argument("--places", type=int, default=6)

    b = sub.add_parser("decode", help="ETS timestamp -> datetime")
    b.add_argument("value")
    b.add_argument("--epoch", default="1970-01-01T00:00:00Z")

    c = sub.add_parser("between", help="ETS duration between two datetimes")
    c.add_argument("start")
    c.add_argument("end")
    c.add_argument("--places", type=int, default=5)

    d = sub.add_parser("explain", help="break an ETS value into named units")
    d.add_argument("value")

    args = p.parse_args(argv)
    try:
        if args.cmd == "encode":
            print(to_ets(_parse_dt(args.when), _parse_dt(args.epoch), args.places))
        elif args.cmd == "decode":
            print(from_ets(args.value, _parse_dt(args.epoch)).isoformat())
        elif args.cmd == "between":
            s = duration(_parse_dt(args.start), _parse_dt(args.end))
            print(format_ets(s, args.places))
            print(explain(s))
        elif args.cmd == "explain":
            print(explain(parse_ets(args.value)))
    except ValueError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
