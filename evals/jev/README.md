# Jev validation

How this repo uses TypeSafe's Jev model, what it asks, how the answers are scored, and what the first run showed.

## Role

Jev is a maintainer-side second opinion on data that code can't check for itself. It is never part of the page, the build, or the tests.

| Owned by code (tests decide) | Asked of Jev (second opinion only) |
|---|---|
| Base-60 digits, seconds, explanations: `tests/ets.test.mjs` against `ets.py` | Is each place in `docs/cities.js` paired with the right IANA zone? |
| Wall time to instant, DST gaps and overlaps: `tests/zone.test.mjs` | For worked cases, is the shown UTC offset right for that place and date? |
| Zone names exist in the runtime tz database: `tests/cities.test.mjs` | For worked cases, does the DST note describe what happened? |

Why the split: arithmetic and tz rules have exact answers, so a probability adds nothing there. Whether "Hanoi" should map to `Asia/Ho_Chi_Minh` is world knowledge, which is where a model can catch a curation slip.

## Files

| File | What it is |
|---|---|
| `scripts/jev-validate.mjs` | Builds the requests, calls Jev (`--write`), checks staleness (`--check`), prints flags (`--report`), shows payloads (`--dry-run`) |
| `ops/jev-review.json` | The committed raw run: every request's state, questions, answers, latency, plus model id and token totals |
| `evals/jev/labels.json` | Expected answer for every question, the basis for each, and the gate |
| `scripts/jev-eval.mjs` | Scores the saved run against the labels; `--gate` exits 1 on failure |

## Requests

One System One call per request, Noul questions only, model alias `jev-latest`.

- Places: the 189 rows in chunks of 20, one question per row: "Is `rows[i].zone` the IANA time zone whose clock rules people in `rows[i].place`, `rows[i].country` actually use today?" with true and false criteria.
- Controls: 6 deliberately wrong pairings asked the same way (Denver as Chicago, Phoenix as Denver, Kathmandu as Kolkata, Perth as Sydney, Madrid as London, Honolulu as Anchorage). Expected answer: no. They measure whether Jev catches errors at all.
- Cases: 10 worked conversions (Denver summer, Denver spring-forward gap, Denver fall-back overlap, Phoenix, Kathmandu, Lord Howe Island, St. John's, London gap, Apia, Tehran). Two questions each: `offset_correct` and `dst_note_correct`. The state is what the page shows, computed by `docs/zone.js`.

Run `node scripts/jev-validate.mjs --dry-run` to see exact payloads.

## Running it

The key comes from `TYPESAFE_API_KEY`, or from the macOS Keychain generic password named in `TYPESAFE_KEYCHAIN_SERVICE`. The maintainer's item is `Jev` (case-sensitive). The script never prints the key.

Literal
```bash
TYPESAFE_KEYCHAIN_SERVICE=Jev node scripts/jev-validate.mjs --write
```
Keychain and network access mean this can't run inside a restrictive sandbox. Each response's usage counters go to delegated-watch through `~/Git/delegated-watch-record/scripts/typesafe-capture.mjs --record` before anything else reads the response, because TypeSafe publishes no usage endpoint. A machine without that script warns on stderr and carries on; those calls stay uncounted.

Rerun `--write` when `--check` reports a stale request: any change to `docs/cities.js`, `docs/zone.js` output for a case, the controls, or the question wording changes a request's state or questions hash.

## Policy

Thresholds live in code, not in the model, so changing them never needs a new call.
- `--report`: an answer under 0.35 is FLAG, 0.35 to 0.65 is near (too close to count as evidence), above 0.65 is ok.
- `scripts/jev-eval.mjs`: decision threshold 0.5. Metrics per group: accuracy, Brier score, mean probability given to the correct answer, and hard misses (the correct answer got under 0.35).
- Gate (`labels.json`): every control caught (recall 1.0), and no hard miss on a real place row. The gate says Jev is still a useful screen for the place table. It doesn't gate the page.

When Jev disagrees with a row: check the row against tz database rules by hand. If the row is wrong, fix `docs/cities.js` and rerun. If the row is right, it's a model miss; leave the label alone.

## First run, 2026-12-08

Model jev-1.14.0, 21 requests, 215 questions, 34,924 input and 4,212 output tokens.

| Group | n | Accuracy | Brier | Mean p(correct) | Hard misses |
|---|---|---|---|---|---|
| places | 189 | 0.995 | 0.010 | 0.928 | 0 |
| controls | 6 | 1.000 | 0.031 | 0.888 | 0 |
| case: offset_correct | 10 | 0.700 | 0.133 | 0.746 | 1 |
| case: dst_note_correct | 10 | 0.900 | 0.112 | 0.749 | 0 |

Gate: pass.

What it means:
- Place screening works. All 6 controls were caught, though the subtle one (Phoenix as `America/Denver`: same winter offset, no DST) only at 0.41. The one place below 0.5 (Abu Dhabi to `Asia/Dubai`, 0.47) is correct; so are Quito (0.60) and Amman (0.64).
- DST questions aren't informative. Jev was confident (0.89 to 0.98) on fixed-offset zones and near 0.5 on every case where DST was in play, including correct ones; its one hard miss was a correct Denver offset (0.26). All 12 non-ok answers were checked against the tz database and are model misses. DST correctness stays with `tests/zone.test.mjs` and `scripts/e2e.mjs`.
- One curation fix came before the run, not from it: Hanoi was first entered as `Asia/Bangkok` and changed to `Asia/Ho_Chi_Minh` during review. A future experiment could restore a known slip like that to measure recall on realistic errors rather than planted ones.

## Limits

- Controls are planted and few. Recall of 6 of 6 is weak evidence about subtle real-world errors.
- Labels for real rows assume the curated table is right. A wrong row that Jev also accepts would go unnoticed by both.
- Results belong to one model version. `jev-latest` moves; rerun and compare when the model id in a new run differs.
