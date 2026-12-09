"""Write tests/fixtures.json from ets.py, the reference implementation.

The JavaScript core in docs/ets.js must reproduce every value here.
Run: python3 scripts/gen_fixtures.py          (write)
     python3 scripts/gen_fixtures.py --check  (exit 1 if the committed file is stale)
"""

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import ets  # noqa: E402

UTC = timezone.utc

SECONDS = [
    0, 1, 59, 60, 61, 3599, 3600, 86399, 86400, ets.CYCLET - 1, ets.CYCLET,
    ets.TEMPORA, ets.GENERATION - 1, ets.GENERATION, ets.GENERATION * 61 + 7,
    108, 1_000_000_000, 1_710_028_800, 2_000_000_000, 4_102_444_800,
    -1, -60, -86400, -ets.TEMPORA, -6_106_017_600, 253_402_300_799,
]

INSTANTS = [
    datetime(1970, 1, 1, tzinfo=UTC),
    datetime(2024, 3, 10, tzinfo=UTC),
    datetime(2025, 3, 10, 12, tzinfo=UTC),
    datetime(2040, 5, 4, tzinfo=UTC),
    datetime(1776, 7, 4, 12, tzinfo=UTC),
    datetime(1, 1, 1, tzinfo=UTC),
    datetime(9999, 12, 31, 23, 59, 59, tzinfo=UTC),
]


def main() -> None:
    out = {
        "generated_by": "scripts/gen_fixtures.py from ets.py",
        "format": [
            {"seconds": s, "places": p, "ets": ets.format_ets(s, p), "explain": ets.explain(s)}
            for s in SECONDS for p in (5, 6)
        ],
        "timestamps": [
            {"utc": dt.isoformat(), "posix": ets.duration(ets.UNIX_EPOCH, dt), "ets": ets.to_ets(dt)}
            for dt in INSTANTS
        ],
    }
    path = ROOT / "tests" / "fixtures.json"
    text = json.dumps(out, indent=2) + "\n"
    if "--check" in sys.argv:
        if not path.exists() or path.read_text() != text:
            print(f"{path.relative_to(ROOT)} is stale; run python3 scripts/gen_fixtures.py", file=sys.stderr)
            sys.exit(1)
        print(f"{path.relative_to(ROOT)} matches ets.py")
        return
    path.write_text(text)
    print(f"wrote {path.relative_to(ROOT)}: {len(out['format'])} format, {len(out['timestamps'])} timestamp cases")


if __name__ == "__main__":
    main()
