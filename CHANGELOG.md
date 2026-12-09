# Changelog

All notable changes to this project are recorded here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- CI runs on Node 22: test files are passed explicitly, actions are pinned by SHA, and an accessibility job runs the published a11y scan Action (no critical or serious findings).
- robots.txt lists explicit crawler allows, matching the portfolio default.
- Repository made public on 2026-12-08; SECURITY.md points to private vulnerability reporting, now enabled.

### Added

- Split license: MIT for code (`LICENSE`, with a scope list), CC BY 4.0 for the standard, documentation, page text and images (`LICENSE-SPEC`).
- `CITATION.cff` and "Cite as" lines in the README and on the page, crediting the original 2021 post "Earth Temporal Standard" (archived) and the 2024 revision.
- Link-outs to the source essay, Quit Screwing with Time on sam-rogers.com: a byline under the page title, the sidebar, and the footer.

## [0.1.0] - 2026-12-08

### Added

- Static converter page in `docs/` for GitHub Pages: date, time and place to an ETS timestamp, a live ETS clock, a unit table, and a note for local times that daylight saving skips or repeats.
- `docs/ets.js`, a JavaScript port of `ets.py`, checked against fixtures generated from `ets.py` (`scripts/gen_fixtures.py`, `tests/fixtures.json`).
- `docs/zone.js`: local wall time in an IANA zone to POSIX seconds through `Intl`, with Temporal-style "compatible" handling of skipped and repeated times.
- `docs/cities.js`: 189 curated places mapped to IANA zones, plus every runtime zone as a fallback.
- `scripts/jev-validate.mjs`: optional TypeSafe Jev second opinion on the place table and worked DST cases, with known-wrong control rows. Writes `ops/jev-review.json`. Not part of the build or tests.
- Jev eval: `evals/jev/labels.json` and `scripts/jev-eval.mjs` score the saved run (accuracy, Brier, hard misses) and gate on control recall; `--check` mode flags a stale run. Method and results in `evals/jev/README.md`.
- Scripted checks: `scripts/check.mjs` runs tests, fixture freshness, served-site checks and the Jev staleness and eval gates; `--browser` adds `scripts/e2e.mjs` (real-page conversions) and `scripts/a11y.mjs` (axe gate, no critical or serious findings).
- CI workflow for the hermetic checks and the browser e2e.
- Hosted-site files: favicon, web manifest, 404 page, robots.txt, sitemap.xml, Open Graph image.

### Changed

- `.gitignore` follows the portfolio baseline.
