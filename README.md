# Earth Temporal Standard (ETS)

[![Project Status: WIP – Initial development is in progress, but there has not yet been a stable, usable release suitable for the public.](https://www.repostatus.org/badges/latest/wip.svg)](https://www.repostatus.org/#wip)

Base-60 time: seconds, minutes and hours, with the same ×60 ladder continued past the hour.

| Place | Unit | Size |
|---|---|---|
| SS | second | 1 s |
| MM | minute | 60 s |
| HH | hour | 60 min |
| CC | cyclet | 60 h (2.5 days) |
| TT | tempora | 60 cyclets (150 days) |
| GG | generation | 60 tempora (9,000 days, about 24.6 years) |

Higher places continue at ×60, unnamed. Values are signed whole seconds, written most significant place first, two digits per place.

This repo holds two things:
- `docs/`: the converter page, served by GitHub Pages. Date, time and place in, ETS timestamp out. No build step, no dependencies, no network.
- `ets.py`: the reference converter in Python. The page's JavaScript is checked against it.

## Converter page

Planned URL: https://snapsynapse.github.io/earth-temporal-standard/

Preview locally (any static server works):
```bash
python3 -m http.server 8765 --directory docs
```
Then open http://127.0.0.1:8765/.

How it works:
- `docs/zone.js` turns a local date and time in an IANA zone into an instant, using the browser's time zone database. A time that daylight saving skips is moved forward by the gap; a time it repeats uses the first occurrence. The page says when either happens.
- `docs/ets.js` formats that instant as seconds since 1970-01-01 UTC in base 60.
- `docs/cities.js` is a hand-curated list of 189 places. Any IANA zone name also works.

## Python converter

Standard library only. Python 3.9+.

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

## Checks

All scripted checks, hermetic (no network, browser or key):
```bash
npm run check
```
Adds the browser end-to-end check and the accessibility gate (needs Puppeteer and the a11y-audit scanner):
```bash
npm run check:browser
```

| Check | Script | What it proves |
|---|---|---|
| JavaScript tests | `tests/*.test.mjs` | `docs/ets.js` matches `ets.py`; DST gaps and overlaps; place table zones exist |
| Python tests | `test_ets.py` | Reference converter and the corrected blog examples |
| Parity fixtures fresh | `scripts/gen_fixtures.py --check` | `tests/fixtures.json` still matches `ets.py` |
| Served site | `scripts/check-site.mjs` | Hosted files present, one canonical URL, OG image 1200x630, no network calls or storage in `docs/` |
| Jev run not stale | `scripts/jev-validate.mjs --check` | The committed Jev answers still describe the current data and questions |
| Jev eval gate | `scripts/jev-eval.mjs --gate` | The recorded run caught every control and hard-missed no real place |
| Browser e2e | `scripts/e2e.mjs` | The real page converts 7 cases correctly, rejects unknown places, serves 404 |
| Accessibility gate | `scripts/a11y.mjs` | axe finds no critical or serious issues on the page or 404 |

CI (`.github/workflows/ci.yml`) runs the hermetic checks and the browser e2e. The accessibility gate runs locally, since its scanner lives in the a11y-audit skill.

After changing `ets.py`, regenerate the parity fixtures:
```bash
python3 scripts/gen_fixtures.py
```

## Jev validation (optional, maintainer only)

TypeSafe's Jev model gives a second opinion on the place-to-zone table and on worked DST cases. It is never part of the page, build or tests; raw answers are committed to `ops/jev-review.json` and scored by `scripts/jev-eval.mjs` against `evals/jev/labels.json`. First-run finding: a good screen for wrong place rows (caught 6 of 6 controls), not informative about DST offsets. Full method, policy and results: [evals/jev/README.md](evals/jev/README.md).

## Spec decisions

| Question | v0.1 answer |
|---|---|
| Epoch | POSIX, 1970-01-01T00:00:00Z |
| Time scale | POSIX: leap seconds ignored, matching computer clocks |
| Sub-second places | None. Whole seconds only |
| Display width | Six places (GG:TT:CC:HH:MM:SS) on the page; more when needed |
| Local rhythm | Out of scope. The place only decides which instant a local time means |

## Cite as

Sam Rogers, "Earth Temporal Standard," sam-rogers.com, March 21, 2021. Archived: https://web.archive.org/web/20210510181113/https://sam-rogers.com/earth-temporal-standard

Revised as: Sam Rogers, "Quit Screwing with Time," March 10, 2024. https://sam-rogers.com/quit-screwing-with-time

`CITATION.cff` carries the same citation in machine-readable form.

## License

Split by what's licensed. Code (`ets.py`, `docs/*.js`, scripts, tests) is MIT: see `LICENSE`. The standard itself (the place ladder and the names cyclet, tempora and generation), the documentation, the page text and the images are CC BY 4.0: see `LICENSE-SPEC`. Reuse under CC BY 4.0 needs credit, a link to the license, and a note of any changes. The scope list at the end of `LICENSE` says which files fall under which license.
