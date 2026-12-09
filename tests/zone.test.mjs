// Local wall time + IANA zone -> POSIX seconds, including DST edges.
import { test } from "node:test";
import assert from "node:assert/strict";
import { zonedToPosix, formatOffset, offsetAt, isValidZone } from "../docs/zone.js";

const z = (y, mo, d, h, mi, zone, s = 0) =>
  zonedToPosix({ year: y, month: mo, day: d, hour: h, minute: mi, second: s }, zone);
const iso = (t) => new Date(t * 1000).toISOString().replace(".000", "");

test("plain offsets", () => {
  assert.equal(iso(z(2024, 3, 10, 0, 0, "UTC").seconds), "2024-03-10T00:00:00Z");
  assert.equal(iso(z(2024, 3, 10, 0, 0, "Asia/Kathmandu").seconds), "2024-03-09T18:15:00Z");
  assert.equal(iso(z(2024, 7, 1, 12, 0, "America/St_Johns").seconds), "2024-07-01T14:30:00Z");
  assert.equal(iso(z(2024, 7, 1, 12, 0, "Pacific/Kiritimati").seconds), "2024-06-30T22:00:00Z");
  assert.equal(iso(z(2024, 7, 1, 12, 0, "America/Phoenix").seconds), "2024-07-01T19:00:00Z");
});

test("skipped wall time moves forward by the gap", () => {
  const r = z(2024, 3, 10, 2, 30, "America/Denver");
  assert.equal(r.status, "skipped");
  assert.equal(iso(r.seconds), "2024-03-10T09:30:00Z"); // 03:30 MDT
  assert.equal(z(2024, 3, 31, 1, 30, "Europe/London").status, "skipped");
});

test("repeated wall time takes the first occurrence", () => {
  const r = z(2024, 11, 3, 1, 30, "America/Denver");
  assert.equal(r.status, "ambiguous");
  assert.equal(iso(r.seconds), "2024-11-03T07:30:00Z"); // MDT
  assert.equal(iso(r.laterSeconds), "2024-11-03T08:30:00Z"); // MST
});

test("half-hour DST (Lord Howe)", () => {
  assert.equal(formatOffset(z(2024, 1, 15, 12, 0, "Australia/Lord_Howe").offset), "+11:00");
  assert.equal(formatOffset(z(2024, 7, 15, 12, 0, "Australia/Lord_Howe").offset), "+10:30");
});

test("exact round trip across a year of hours", () => {
  const zone = "Europe/Berlin";
  for (let t = Date.UTC(2024, 0, 1) / 1000; t < Date.UTC(2025, 0, 1) / 1000; t += 3600 * 7) {
    const d = new Date((t + offsetAt(t, zone)) * 1000);
    const r = zonedToPosix({
      year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
      hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(),
    }, zone);
    assert.ok(r.seconds === t || r.laterSeconds === t, `round trip ${iso(t)}`);
  }
});

test("far past and far future dates", () => {
  assert.equal(iso(z(1, 1, 1, 0, 0, "UTC").seconds), "0001-01-01T00:00:00Z");
  assert.equal(z(9999, 12, 31, 23, 59, "UTC", 59).seconds, 253402300799);
  assert.equal(z(1776, 7, 4, 12, 0, "UTC").seconds, -6106017600);
});

test("formatOffset and zone validation", () => {
  assert.equal(formatOffset(-25196), "-06:59:56");
  assert.equal(formatOffset(20700), "+05:45");
  assert.equal(formatOffset(0), "+00:00");
  assert.ok(isValidZone("America/Denver"));
  assert.ok(!isValidZone("Mars/Olympus_Mons"));
});
