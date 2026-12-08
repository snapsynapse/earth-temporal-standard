# Medium corrections: Quit Screwing with Time

Medium post: https://medium.com/p/b3fea0402607
Source of truth: LocalBrain `2_Writing/sam-rogers.com/Blog/quit-screwing-with-time.md` (already corrected).
The Medium text may differ slightly from the vault copy, so search for each "find" phrase rather than trusting exact wording.
All values were checked with `ets.py`, and `test_ets.py` pins them.

## Factual and math fixes

1. Find "The Mayans used Base60 for their time calculations as well." Replace with "The Babylonians carried it forward into astronomy, and it's still how we measure angles today." (The Maya counted in base 20.)
2. Find "Here's what it could look like." Replace with "Here's what it could look like, counting from midnight (UTC) on the day I wrote this, March 10, 2024."
3. High Noon example: change 02:26:18:00:00 to 02:26:12:00:00.
4. Star Wars Day 2040 example: change 39:19:12:00:00 to 39:19:36:00:00.
5. July 4th 1776 example: change 10:03:05:12:00:00 to 10:03:05:24:00:00.

## Typos

1. "remember that is always daytime" becomes "remember that it is always daytime"
2. "Shouldn't every year should have" becomes "Shouldn't every year have"
3. "and we if don't need" becomes "and if we don't need"
4. "regardless of how our archaic and outdated our representations" becomes "regardless of how archaic and outdated our representations"
5. "detectible" becomes "detectable"

## Correction note (add at the end)

_Correction, December 2026: the three worked examples were off by 6 to 24 hours, and an earlier version said the Maya used base 60 (they used base 20). Both are fixed above, and the examples now name the day they count from._

## Not changed, but worth knowing

- The relativity line is fine as a claim about human perception. GPS satellites and optical clocks do detect the effect, so a careful reader could still push back.
- The epoch question raised in "But, but, but..." is still open. `README.md` in this folder lists it with four other spec decisions.
