// Parity: docs/ets.js must match ets.py on every fixture.
// Regenerate fixtures with: python3 scripts/gen_fixtures.py
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as ets from "../docs/ets.js";

const fx = JSON.parse(readFileSync(new URL("./fixtures.json", import.meta.url), "utf8"));

test("unit sizes", () => {
  assert.equal(ets.CYCLET / 86400, 2.5);
  assert.equal(ets.TEMPORA / 86400, 150);
  assert.equal(ets.GENERATION / 86400, 9000);
});

test("format and explain match ets.py", () => {
  for (const c of fx.format) {
    assert.equal(ets.formatEts(c.seconds, c.places), c.ets, `format ${c.seconds}`);
    assert.equal(ets.explain(c.seconds), c.explain, `explain ${c.seconds}`);
    assert.equal(ets.parseEts(c.ets), c.seconds, `parse ${c.ets}`);
  }
});

test("timestamps match ets.py", () => {
  for (const c of fx.timestamps) {
    assert.equal(Date.parse(c.utc) / 1000, c.posix, c.utc);
    assert.equal(ets.formatEts(c.posix, 6), c.ets, c.utc);
  }
});

test("blog examples (corrected)", () => {
  const post = Date.UTC(2024, 2, 10) / 1000;
  assert.equal(ets.formatEts(Date.UTC(2025, 2, 10, 12) / 1000 - post), "02:26:12:00:00");
  assert.equal(ets.formatEts(Date.UTC(2040, 4, 4) / 1000 - post), "39:19:36:00:00");
});

test("rejects bad input", () => {
  assert.throws(() => ets.parseEts("00:60:00"));
  assert.throws(() => ets.parseEts("12:ab"));
  assert.throws(() => ets.formatEts(1.5));
});

test("places rows", () => {
  const rows = ets.places(ets.GENERATION + ets.HOUR);
  assert.deepEqual(rows.map((r) => r.code), ["GG", "TT", "CC", "HH", "MM", "SS"]);
  assert.deepEqual(rows.map((r) => r.value), [1, 0, 0, 1, 0, 0]);
});
