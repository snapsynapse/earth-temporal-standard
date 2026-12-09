#!/usr/bin/env node
// Every scripted check, in order. Stops at the first failure.
//   node scripts/check.mjs            hermetic checks: no network, no browser, no key
//   node scripts/check.mjs --browser  also the browser e2e and the accessibility gate
// The live Jev call (scripts/jev-validate.mjs --write) is never run from here.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const node = process.execPath;
// Explicit files: Node 22 reads a bare directory argument as one test file.
const testFiles = readdirSync(join(ROOT, "tests")).filter((f) => f.endsWith(".test.mjs")).map((f) => `tests/${f}`);
const STEPS = [
  ["JavaScript tests", node, ["--test", ...testFiles]],
  ["Python tests", "python3", ["-m", "unittest", "-q", "test_ets.py"]],
  ["Parity fixtures fresh", "python3", ["scripts/gen_fixtures.py", "--check"]],
  ["Served site", node, ["scripts/check-site.mjs"]],
  ["Jev run not stale", node, ["scripts/jev-validate.mjs", "--check"]],
  ["Jev eval gate", node, ["scripts/jev-eval.mjs", "--gate"]],
];
if (process.argv.includes("--browser")) {
  STEPS.push(["Browser e2e", node, ["scripts/e2e.mjs"]], ["Accessibility gate", node, ["scripts/a11y.mjs"]]);
}

for (const [name, cmd, args] of STEPS) {
  process.stdout.write(`\n== ${name}\n`);
  const r = spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" });
  if (r.status !== 0) {
    console.error(`\ncheck: "${name}" failed (exit ${r.status ?? r.error?.code})`);
    process.exit(1);
  }
}
console.log(`\ncheck: all ${STEPS.length} steps passed`);
