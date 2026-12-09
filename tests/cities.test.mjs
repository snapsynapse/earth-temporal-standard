// The place table: every zone exists, every label is unique.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CITIES, label } from "../docs/cities.js";
import { isValidZone } from "../docs/zone.js";

test("every zone is known to the runtime tz database", () => {
  const bad = CITIES.filter(([, , zone]) => !isValidZone(zone));
  assert.deepEqual(bad, []);
});

test("labels are unique", () => {
  const labels = CITIES.map(label);
  assert.equal(new Set(labels).size, labels.length);
});

test("table size is in the curated range", () => {
  assert.ok(CITIES.length >= 150, `only ${CITIES.length} places`);
});
