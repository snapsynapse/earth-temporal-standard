# ETS converter

Reference converter for the Earth Temporal Standard (ETS): base-60 places continued past the hour.

| Place | Unit | Size |
|---|---|---|
| SS | second | 1 s |
| MM | minute | 60 s |
| HH | hour | 60 min |
| CC | cyclet | 60 h (2.5 days) |
| TT | tempora | 60 cyclets (150 days) |
| GG | generation | 60 tempora (9,000 days, about 24.6 years) |

Higher places continue at x60, unnamed. Values are signed whole seconds, written most significant place first, two digits per place.

Standard library only. Python 3.9+.

## Use

Duration between two datetimes (no offset means UTC):
```bash
python3 ets.py between 1776-07-04T12:00 2024-03-10
```
Timestamp from the default epoch (1970-01-01T00:00:00Z):
```bash
python3 ets.py encode now
```
Back to a datetime:
```bash
python3 ets.py decode 02:51:16:24:00:00
```
Break a value into named units:
```bash
python3 ets.py explain 02:26:12:00:00
```
Tests, including the corrected examples from the 2024 post:
```bash
python3 -m unittest test_ets.py
```

## Open questions

These are spec decisions, not code decisions. The converter takes a default for each so it can run.

1. Epoch. The default is the POSIX epoch (1970-01-01T00:00:00Z) for interoperability. The 2024 post measured from its own publish date. A standard needs exactly one.
2. Time scale. POSIX time ignores leap seconds, so it isn't pure elapsed time. TAI is pure elapsed time but disagrees with every computer clock by 37 s and counting. Default: POSIX.
3. Sub-second places. 60 "thirds" per second continues the ladder (Al-Biruni's precedent). It isn't implemented yet.
4. Display width. Five places (TT:CC:HH:MM:SS) cover durations up to about 24.6 years. Timestamps from 1970 already need six.
5. Local rhythm. ETS removes time zones from the value, but a cyclet starts at a different local time of day every 2.5 days. Daily life still runs on the sun, so the spec has to say how people refer to "morning."
