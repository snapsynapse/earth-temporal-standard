# INTENT

Project status: WIP (repostatus.org), as of 2026-12-10.

Scope: Earth Temporal Standard (ETS). Project-level decisions only.

## What this is

ETS writes time as a signed count of whole seconds in base 60, continuing the seconds, minutes and hours ladder upward as cyclets (60 h), tempora (150 days) and generations (9,000 days). This repo holds the reference Python converter and a static converter page.

## Why it exists

Sam first published ETS as "Earth Temporal Standard" on sam-rogers.com on 2021-03-21 (units then named span and spread; archived at https://web.archive.org/web/20210510181113/https://sam-rogers.com/earth-temporal-standard), then revised it as the 2024 post "Quit Screwing with Time" (https://sam-rogers.com/quit-screwing-with-time). This repo is the working half of that post: something people can play with, not a reform proposal. Success is readership, not citations.

## Design invariants

1. The page is deterministic: same input and same tz database give the same output. No model, no network, no tracking at runtime.
2. Arithmetic lives in code and is tested against `ets.py`. Model calls (Jev) are a maintainer-side second opinion on world-knowledge data, never part of the build or tests.
3. Static files only, served from `docs/` by GitHub Pages. No build step.

## Scope boundaries

In scope for v0.1: one page that converts a date, time and place to an ETS timestamp.
Out of scope for v0.1: meeting planner, link generator, durations UI, sub-second places, a whitepaper or normative spec.

## Conformance philosophy

N/A because ETS isn't an open-spec repo.

## Admission criteria for changes

N/A because ETS isn't an open-spec repo.

## Relationships to other PAICE standards

None. `~/Git/agentic-time` (human time bands for agent interfaces) is the lead project this split from.

## Exceptions to Repo Standards

- No `CNAME`: served at snapsynapse.github.io until a domain is chosen.
- No `llms.txt`: the page isn't promoted as an agent-facing surface.

## Open items

- Medium corrections: `medium-corrections.md`, applied by hand by Sam.
- Sync and publish the corrected post to sam-rogers.com (source of truth: the LocalBrain vault, `2_Writing/sam-rogers.com/Blog/quit-screwing-with-time.md`).
- `drafts/` is leftover whitepaper prep. Disposition not yet decided.
- Upload `imgs/og.png` as the GitHub social preview (Settings, General). GitHub has no API for it.

## Changelog

### 2026-12-08: repository public

- Made public after the license was added. History was checked for secrets first; commits use the GitHub noreply address. Private vulnerability reporting is enabled.
- GitHub reports the license as NOASSERTION because of the scope footer after the MIT text, the same as graceful-boundaries and hardguard25. Accepted.

### 2026-12-08: split license and citation

- Code under MIT (`LICENSE`); the standard, documentation, page text and images under CC BY 4.0 (`LICENSE-SPEC`). NC rejected: it adds no credit and deters reuse.
- Credit runs to the 2021 original post, found in the Wayback Machine, with the 2024 essay as the revision. `CITATION.cff` carries both.
- Copyright can't require credit for the idea itself; priority dates, the citation file and the unit names do that work.

### 2026-12-08: toy page v0.1 goes ahead

- Builds the optional toy page the earlier decision allowed: date, time and place to ETS, single static page, look modeled on timeanddate.com's layout under its own name.
- Spec answers for v0.1: POSIX epoch, POSIX time scale, whole seconds, six displayed places; local rhythm out of scope.
- Place input is a curated city table plus raw IANA zones, not a geocoder, so the page stays deterministic.
- Hosting: GitHub Pages from `main` `/docs` at snapsynapse.github.io, no custom domain yet.
- Jev (TypeSafe) is used as a maintainer-side check on the place table and DST cases via `scripts/jev-validate.mjs`, with known-wrong controls.

### 2026-12-08: no whitepaper

- ETS is done as the corrected 2024 post plus the converter in this repo.
- Why: ETS doesn't settle an argument anyone is having today, and uniform time reforms have a 100% failure record. Machines already count in seconds, so ETS adds nothing for agents.
- Split out of `~/Git/agentic-time` the same day.
