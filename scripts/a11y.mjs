#!/usr/bin/env node
// Accessibility gate: serves docs/ and runs the a11y-audit skill's axe scanner
// with --fail-on major (no critical or serious findings; portfolio bar).
// Run: node scripts/a11y.mjs
// Scanner: $A11Y_AUDIT_SCAN, else ~/.claude/skills/a11y-audit/scripts/scan.js.
// Raw output: working/a11y/scan.json (gitignored).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { serveDocs } from "./serve.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCAN = process.env.A11Y_AUDIT_SCAN || join(homedir(), ".claude/skills/a11y-audit/scripts/scan.js");
if (!existsSync(SCAN)) {
  console.error(`a11y: scanner not found at ${SCAN}; set A11Y_AUDIT_SCAN`);
  process.exit(2);
}
mkdirSync(join(ROOT, "working/a11y"), { recursive: true });
const server = await serveDocs();
// Async spawn so this process keeps serving while the scanner runs.
const code = await new Promise((resolve) => {
  const p = spawn(process.execPath, [SCAN, "--root", ROOT,
    "--urls", `${server.url},${server.url}404.html`,
    "--output", join(ROOT, "working/a11y/scan.json"), "--summary", "--fail-on", "major"], { stdio: "inherit" });
  p.on("exit", resolve);
});
server.close();
process.exit(code ?? 1);
