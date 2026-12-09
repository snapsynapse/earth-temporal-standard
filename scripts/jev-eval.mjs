#!/usr/bin/env node
// Score a saved Jev run (ops/jev-review.json) against evals/jev/labels.json.
//
//   node scripts/jev-eval.mjs          print metrics
//   node scripts/jev-eval.mjs --gate   also exit 1 when the gate in labels.json fails
//   node scripts/jev-eval.mjs --json   metrics as JSON
//
// Deterministic: reads two committed files, calls nothing. The metrics say how
// far Jev can be trusted for each kind of question, not whether the page is
// right; the page's correctness belongs to tests/.

import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const run = JSON.parse(readFileSync(join(ROOT, "ops", "jev-review.json"), "utf8"));
const labels = JSON.parse(readFileSync(join(ROOT, "evals", "jev", "labels.json"), "utf8"));
const gate = labels.gate;
const T = gate.decision_threshold;

function expected(kind, qid) {
  const o = labels.overrides[`${kind}:${qid}`];
  if (o) return o.expected;
  const d = labels.defaults[kind];
  if (!d) throw new Error(`no label default for kind ${kind}`);
  return d.expected;
}

// group key: kind, and for cases the question type (offset vs note)
const groups = new Map();
for (const r of run.requests) {
  for (const [qid, a] of Object.entries(r.answers)) {
    const g = r.kind === "case" ? `case:${qid}` : r.kind;
    const p = a.noul;
    if (typeof p !== "number") throw new Error(`non-Noul answer ${r.kind}:${qid}`);
    const y = expected(r.kind, qid);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({ p, y });
  }
}

function metrics(items) {
  const n = items.length;
  const correct = items.filter(({ p, y }) => (p >= T) === y).length;
  const brier = items.reduce((s, { p, y }) => s + (p - (y ? 1 : 0)) ** 2, 0) / n;
  const confidence = items.reduce((s, { p, y }) => s + (y ? p : 1 - p), 0) / n;
  const hardMiss = items.filter(({ p, y }) => (y ? p < gate.hard_flag_below : p > 1 - gate.hard_flag_below)).length;
  return { n, accuracy: correct / n, brier, mean_p_correct: confidence, hard_misses: hardMiss };
}

const out = { model: run.model, generated_at: run.generated_at, threshold: T, groups: {} };
for (const [g, items] of [...groups].sort()) out.groups[g] = metrics(items);

const ctl = out.groups.controls;
const plc = out.groups.places;
const failures = [];
if (!ctl || ctl.accuracy < gate.min_control_recall) failures.push(`control recall ${ctl?.accuracy ?? 0} < ${gate.min_control_recall}`);
if (!plc || plc.hard_misses > gate.max_place_hard_flags) failures.push(`place hard flags ${plc?.hard_misses} > ${gate.max_place_hard_flags}`);
out.gate = { pass: failures.length === 0, failures };

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`jev-eval: ${run.model}, run ${run.generated_at}, decision threshold ${T}`);
  console.log("  group                  n   accuracy  brier   mean p(correct)  hard misses");
  for (const [g, m] of Object.entries(out.groups)) {
    console.log(`  ${g.padEnd(22)} ${String(m.n).padStart(3)}   ${m.accuracy.toFixed(3)}    ${m.brier.toFixed(3)}   ${m.mean_p_correct.toFixed(3)}            ${m.hard_misses}`);
  }
  console.log(`  gate: ${out.gate.pass ? "pass" : "FAIL: " + failures.join("; ")}`);
}
if (process.argv.includes("--gate") && !out.gate.pass) process.exit(1);
