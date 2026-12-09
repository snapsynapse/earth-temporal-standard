#!/usr/bin/env node
// Browser end-to-end check of the converter page: real form, real DOM.
// Run: node scripts/e2e.mjs   (needs Puppeteer; see scripts/browser.mjs)
//
// Expected values are written out literally. The two marked "ets.py" come from
// the Python reference; the rest were derived from the tz database rules named
// beside them, so a regression in zone.js, ets.js or the wiring shows up here.
import { serveDocs } from "./serve.mjs";
import { loadPuppeteer } from "./browser.mjs";

const CASES = [
  { name: "Star Wars Day 2040 UTC (ets.py)", date: "2040-05-04", time: "00:00:00", place: "UTC",
    ets: "02:51:16:24:00:00", utc: "2040-05-04 00:00:00", offset: "UTC+00:00", note: null },
  { name: "Post date (ets.py)", date: "2024-03-10", time: "00:00:00", place: "UTC",
    ets: "02:11:56:48:00:00", utc: "2024-03-10 00:00:00", offset: "UTC+00:00", note: null },
  { name: "Denver repeated hour, first occurrence MDT", date: "2024-11-03", time: "01:30:00", place: "Denver, United States",
    ets: "02:13:32:07:30:00", utc: "2024-11-03 07:30:00", offset: "UTC-06:00", note: /happens twice.*02:13:32:08:30:00/ },
  { name: "Denver skipped hour, read as 03:30 MDT", date: "2024-03-10", time: "02:30:00", place: "Denver, United States",
    ets: "02:11:56:57:30:00", utc: "2024-03-10 09:30:00", offset: "UTC-06:00", note: /doesn't exist/ },
  { name: "Kathmandu +05:45", date: "2024-03-10", time: "00:00:00", place: "Kathmandu, Nepal",
    ets: "02:11:56:42:15:00", utc: "2024-03-09 18:15:00", offset: "UTC+05:45", note: null },
  { name: "IANA name typed directly", date: "2024-07-01", time: "12:00:00", place: "America/St_Johns",
    ets: "02:12:42:14:30:00", utc: "2024-07-01 14:30:00", offset: "UTC-02:30", note: null },
  { name: "Before 1970 is negative", date: "1969-12-31", time: "23:59:00", place: "UTC",
    ets: "-00:00:00:00:01:00", utc: "1969-12-31 23:59:00", offset: "UTC+00:00", note: null },
];

const puppeteer = loadPuppeteer();
if (!puppeteer) {
  console.error("e2e: Puppeteer not found. Install it (npm install --no-save puppeteer) or set PUPPETEER_MODULE.");
  process.exit(2);
}

const server = await serveDocs();
const browser = await puppeteer.launch({ headless: true });
const failures = [];
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(server.url, { waitUntil: "networkidle0" });

  // Loads with a live clock and a result for "now"
  const live = await page.$eval("#now-ets", (e) => e.textContent);
  if (!/^\d{2}(:\d{2}){5}$/.test(live)) failures.push(`live clock shows ${JSON.stringify(live)}`);
  if (await page.$eval("#result", (e) => e.hidden)) failures.push("no result on load");

  const set = (sel, v) => page.$eval(sel, (el, v) => { el.value = v; }, v);
  const text = (sel) => page.$eval(sel, (e) => (e.hidden ? null : e.textContent));
  for (const c of CASES) {
    await set("#date", c.date); await set("#time", c.time); await set("#place", c.place);
    await page.click("button[type=submit]");
    const got = { ets: await text("#result-ets"), utc: await text("#r-utc"), offset: await text("#r-offset"), note: await text("#result-note") };
    if (got.ets !== c.ets) failures.push(`${c.name}: ets ${got.ets}, want ${c.ets}`);
    if (got.utc !== c.utc) failures.push(`${c.name}: utc ${got.utc}, want ${c.utc}`);
    if (got.offset !== c.offset) failures.push(`${c.name}: offset ${got.offset}, want ${c.offset}`);
    if (c.note === null ? got.note !== null : !c.note.test(got.note ?? "")) failures.push(`${c.name}: note ${JSON.stringify(got.note)}`);
    if (await text("#form-error")) failures.push(`${c.name}: unexpected form error`);
  }

  // Unknown place: error shown, field marked invalid, result unchanged
  await set("#place", "Atlantis"); await page.click("button[type=submit]");
  if (!(await text("#form-error"))) failures.push("unknown place shows no error");
  if ((await page.$eval("#place", (e) => e.getAttribute("aria-invalid"))) !== "true") failures.push("unknown place not aria-invalid");

  if (errors.length) failures.push(`console errors: ${errors.join(" | ")}`);

  // 404 page is served for unknown paths (its own 404 console line is expected)
  const r = await page.goto(server.url + "no-such-page", { waitUntil: "load" });
  if (r.status() !== 404 || !(await page.content()).includes("Page not found")) failures.push("404 page not served");
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error(`e2e: ${failures.length} failure(s)`);
  for (const f of failures) console.error("  " + f);
  process.exit(1);
}
console.log(`e2e: ${CASES.length} conversions, unknown place, live clock and 404 ok`);
