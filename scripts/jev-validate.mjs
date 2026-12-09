#!/usr/bin/env node
// Second-opinion checks on the ETS page from TypeSafe's Jev (System One).
//
//   node scripts/jev-validate.mjs --dry-run   print the requests, call nothing
//   node scripts/jev-validate.mjs --write     call Jev, write ops/jev-review.json
//   node scripts/jev-validate.mjs --report    re-apply thresholds to the saved file
//   node scripts/jev-validate.mjs --check     is the saved run stale? no key, no network
//
// NOT PART OF THE BUILD OR THE TESTS, AND MUST NOT BE
//
// The page and its tests are deterministic: no network, no key, no vendor. A
// paid call returning a probability would break that. So the probabilistic
// step runs by hand, its raw answers are committed, and policy (thresholds)
// is applied in code afterwards. Jev never edits data; a person reads the flags.
//
// WHAT JEV IS ASKED, AND WHAT IT IS NOT
//
// Arithmetic stays in code: base-60 digits and seconds are checked against
// ets.py by tests/ets.test.mjs. Jev is asked two kinds of world-knowledge
// questions that code can't answer for itself:
//   1. places: is this IANA zone the right clock for this city? (one Noul per row)
//   2. cases:  for worked conversions, is the UTC offset right for that place
//      on that date, and does any DST note describe what happened? (Nouls)
//
// Key: TYPESAFE_API_KEY in the environment, else the macOS Keychain generic
// password named by TYPESAFE_KEYCHAIN_SERVICE. The key is never printed.
// Usage counters are handed to delegated-watch via typesafe-capture.mjs --record.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { CITIES } from "../docs/cities.js";
import { zonedToPosix, offsetAt, formatOffset, wallFields } from "../docs/zone.js";
import { formatEts } from "../docs/ets.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ARTIFACT = join(ROOT, "ops", "jev-review.json");
const ENDPOINT = process.env.TYPESAFE_BASE_URL || "https://api.typesafe.ai/v1/systemone";
const MODEL = "jev-latest";
const CHUNK = 20; // rows per request; smaller states keep per-question accuracy up

const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);

// --- policy (code, not model) -------------------------------------------------

const FLAG_BELOW = 0.5; // Noul probability of "correct" under this is a flag
const NEAR = [0.35, 0.65]; // too close to call: report, don't treat as evidence

function classify(p) {
  if (p < NEAR[0]) return "FLAG";
  if (p <= NEAR[1]) return p < FLAG_BELOW ? "near-flag" : "near";
  return "ok";
}

// --- requests -----------------------------------------------------------------

function placeRequests(table = CITIES) {
  const out = [];
  for (let i = 0; i < table.length; i += CHUNK) {
    const rows = table.slice(i, i + CHUNK).map(([place, country, zone]) => ({ place, country, zone }));
    const questions = {};
    rows.forEach((r, j) => {
      questions[`row_${i + j}`] = {
        type: "noul",
        instructions:
          `Is \`rows[${j}].zone\` the IANA time zone whose clock rules people in ` +
          `\`rows[${j}].place\`, \`rows[${j}].country\` actually use today?`,
        criteria: {
          true: "The zone is the one the tz database assigns to that place, or a zone with identical current and historical rules for it.",
          false: "The zone belongs to a different region, or its rules differ from the clock used in that place.",
        },
      };
    });
    out.push({ kind: "places", offset: i, state: { rows }, questions });
  }
  return out;
}

// Known-wrong pairings, asked the same way as real rows. They never enter the
// page; they measure whether Jev catches errors at all, so a clean result on
// the real table means something. Expected answer: no.
const CONTROLS = [
  ["Denver", "United States", "America/Chicago"],
  ["Phoenix", "United States", "America/Denver"], // subtle: same offset in winter, no DST
  ["Kathmandu", "Nepal", "Asia/Kolkata"],
  ["Perth", "Australia", "Australia/Sydney"],
  ["Madrid", "Spain", "Europe/London"],
  ["Honolulu", "United States", "America/Anchorage"],
];

function controlRequest() {
  const req = placeRequests(CONTROLS)[0];
  return { ...req, kind: "controls" };
}

// Worked conversions chosen to exercise offsets, DST and odd zones.
const CASES = [
  ["Denver, United States", "America/Denver", 2024, 7, 4, 12, 0],
  ["Denver, United States", "America/Denver", 2024, 3, 10, 2, 30],
  ["Denver, United States", "America/Denver", 2024, 11, 3, 1, 30],
  ["Phoenix, United States", "America/Phoenix", 2024, 7, 4, 12, 0],
  ["Kathmandu, Nepal", "Asia/Kathmandu", 2024, 3, 10, 0, 0],
  ["Lord Howe Island, Australia", "Australia/Lord_Howe", 2024, 1, 15, 12, 0],
  ["St. John's, Canada", "America/St_Johns", 2024, 12, 25, 9, 0],
  ["London, United Kingdom", "Europe/London", 2024, 3, 31, 1, 30],
  ["Apia, Samoa", "Pacific/Apia", 2024, 6, 1, 8, 0],
  ["Tehran, Iran", "Asia/Tehran", 2024, 6, 1, 8, 0],
];

function caseState([placeName, zone, year, month, day, hour, minute]) {
  const r = zonedToPosix({ year, month, day, hour, minute }, zone);
  const w = wallFields(r.seconds, zone);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    entered: { date: `${year}-${pad(month)}-${pad(day)}`, time: `${pad(hour)}:${pad(minute)}`, place: placeName },
    shown: {
      local_time: `${w.year}-${pad(w.month)}-${pad(w.day)} ${pad(w.hour)}:${pad(w.minute)}`,
      zone,
      utc_offset: `UTC${formatOffset(offsetAt(r.seconds, zone))}`,
      utc: new Date(r.seconds * 1000).toISOString().replace(".000Z", "Z"),
      ets: formatEts(r.seconds, 6),
      dst_note:
        r.status === "ambiguous" ? "This local time happens twice because the clocks go back; the first occurrence was used." :
        r.status === "skipped" ? "This local time doesn't exist because the clocks go forward; it was read as the time just after the change." :
        "none",
    },
  };
}

const CASE_QUESTIONS = {
  offset_correct: {
    type: "noul",
    instructions: "Is `shown.utc_offset` the UTC offset that was in force in `entered.place` at `shown.local_time` on that date, taking daylight saving time into account?",
  },
  dst_note_correct: {
    type: "noul",
    instructions: "Is `shown.dst_note` right for that place and moment? \"none\" is right only when that local time occurred exactly once there; a note is right only when it correctly says whether the clocks went forward or back at that time.",
  },
};

function caseRequests() {
  return CASES.map((c, i) => ({ kind: "case", index: i, state: caseState(c), questions: CASE_QUESTIONS }));
}

// --- transport ----------------------------------------------------------------

function apiKey() {
  if (process.env.TYPESAFE_API_KEY) return process.env.TYPESAFE_API_KEY;
  const service = process.env.TYPESAFE_KEYCHAIN_SERVICE;
  if (service) {
    const r = spawnSync("security", ["find-generic-password", "-w", "-s", service], { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
    console.error(`jev-validate: no Keychain generic password named ${JSON.stringify(service)}.`);
  }
  console.error("jev-validate: set TYPESAFE_API_KEY, or TYPESAFE_KEYCHAIN_SERVICE to the Keychain item name.");
  console.error("  Run with --dry-run to see the exact requests without calling anything.");
  process.exit(2);
}

const CAPTURE = process.env.TYPESAFE_CAPTURE_SCRIPT ||
  join(homedir(), "Git/delegated-watch-record/scripts/typesafe-capture.mjs");
let captureWarned = false;
function recordUsage(body) {
  if (!existsSync(CAPTURE)) {
    if (!captureWarned) console.error(`TypeSafe usage NOT captured: ${CAPTURE} not found`);
    captureWarned = true;
    return;
  }
  const r = spawnSync(process.execPath, [CAPTURE, "--record"], { input: JSON.stringify(body), timeout: 15000 });
  if (r.status !== 0) process.stderr.write(r.stderr?.length ? r.stderr : `TypeSafe usage NOT captured (${r.error?.code ?? r.status})\n`);
}

async function ask(key, { state, questions }) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ state, model: MODEL, questions }),
    });
    if ((res.status === 429 || res.status === 529) && attempt < 4) {
      const wait = Number(res.headers.get("retry-after")) * 1000 || 1000 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }
    if (!res.ok) throw new Error(`TypeSafe ${res.status} ${res.statusText}: ${(await res.text()).slice(0, 300)}`);
    const body = await res.json();
    recordUsage(body); // before any assertion: the tokens were spent
    return body;
  }
}

// --- report -------------------------------------------------------------------

const sha = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

function report(saved) {
  const lines = [];
  for (const r of saved.requests) {
    for (const [id, a] of Object.entries(r.answers)) {
      const cls = classify(a.noul);
      if (cls === "ok") continue;
      if (r.kind === "controls") continue;
      if (r.kind === "places") {
        const row = r.state.rows[Number(id.slice(4)) - r.offset];
        lines.push(`${cls.padEnd(9)} ${a.noul.toFixed(3)}  ${row.place}, ${row.country} -> ${row.zone}`);
      } else {
        lines.push(`${cls.padEnd(9)} ${a.noul.toFixed(3)}  case ${r.index} ${id}: ${r.state.entered.place} ${r.state.entered.date} ${r.state.entered.time} -> ${r.state.shown.utc_offset}`);
      }
    }
  }
  const ctl = saved.requests.find((r) => r.kind === "controls");
  if (ctl) {
    const caught = Object.values(ctl.answers).filter((a) => a.noul < FLAG_BELOW).length;
    console.log(`jev-validate: controls: Jev flagged ${caught} of ${Object.keys(ctl.answers).length} known-wrong pairings`);
  }
  const n = saved.requests.reduce((s, r) => s + Object.keys(r.answers).length, 0);
  console.log(`jev-validate: ${n} answers from ${saved.model}, ${lines.length} not ok (flag < ${FLAG_BELOW}, near ${NEAR.join("-")})`);
  for (const l of lines) console.log("  " + l);
}

// --- main ---------------------------------------------------------------------

const requests = [...placeRequests(), controlRequest(), ...caseRequests()];

if (has("--dry-run")) {
  const q = requests.reduce((s, r) => s + Object.keys(r.questions).length, 0);
  console.log(`jev-validate: ${requests.length} requests, ${q} questions. First request of each kind:\n`);
  for (const kind of ["places", "case"]) {
    const r = requests.find((x) => x.kind === kind);
    const few = Object.fromEntries(Object.entries(r.questions).slice(0, 2));
    console.log(JSON.stringify({ state: r.state, model: MODEL, questions: few }, null, 2), "\n");
  }
} else if (has("--check")) {
  // Deterministic, no key, no network: does the saved run still describe the
  // current page data and questions? Exit 1 when any request is stale.
  if (!existsSync(ARTIFACT)) {
    console.error("jev-validate --check: ops/jev-review.json is missing; run --write");
    process.exit(1);
  }
  const saved = JSON.parse(readFileSync(ARTIFACT, "utf8"));
  const id = (r) => `${r.kind}:${r.offset ?? r.index ?? 0}`;
  const byId = new Map(saved.requests.map((r) => [id(r), r]));
  const stale = [];
  for (const r of requests) {
    const s = byId.get(id(r));
    if (!s) stale.push(`${id(r)} not in saved run`);
    else if (sha(s.state) !== sha(r.state)) stale.push(`${id(r)} state changed`);
    else if (sha(s.questions) !== sha(r.questions)) stale.push(`${id(r)} questions changed`);
    byId.delete(id(r));
  }
  for (const k of byId.keys()) stale.push(`${k} saved but no longer asked`);
  if (stale.length) {
    console.error(`jev-validate --check: ${stale.length} stale request(s); rerun --write before trusting ops/jev-review.json`);
    for (const s of stale) console.error("  " + s);
    process.exit(1);
  }
  console.log(`jev-validate --check: ${requests.length} requests match the saved run (${saved.model}, ${saved.generated_at})`);
} else if (has("--report")) {
  report(JSON.parse(readFileSync(ARTIFACT, "utf8")));
} else if (has("--write")) {
  const key = apiKey();
  const saved = { generated_at: new Date().toISOString(), endpoint: ENDPOINT, model: null, requests: [] };
  const usage = { input_tokens: 0, output_tokens: 0 };
  for (const r of requests) {
    const t0 = Date.now();
    const body = await ask(key, r);
    saved.model = body.model;
    usage.input_tokens += body.usage?.input_tokens ?? 0;
    usage.output_tokens += body.usage?.output_tokens ?? 0;
    saved.requests.push({ ...r, state_sha256: sha(r.state), latency_ms: Date.now() - t0, answers: body.answers });
    process.stderr.write(".");
  }
  saved.usage = usage;
  writeFileSync(ARTIFACT, JSON.stringify(saved, null, 2) + "\n");
  console.error(`\nwrote ops/jev-review.json (${usage.input_tokens} in / ${usage.output_tokens} out tokens)`);
  report(saved);
} else {
  console.log("usage: node scripts/jev-validate.mjs --dry-run | --check | --report | --write");
}
