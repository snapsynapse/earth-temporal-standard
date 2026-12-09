// Find Puppeteer without adding it as a dependency: the project's node_modules,
// then PUPPETEER_MODULE, then the a11y-audit skill's pinned copy.
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);

export function loadPuppeteer() {
  const tries = ["puppeteer", process.env.PUPPETEER_MODULE,
    join(homedir(), ".claude/skills/a11y-audit/deps/node_modules/puppeteer")].filter(Boolean);
  for (const t of tries) {
    try {
      if (t !== "puppeteer" && !existsSync(t)) continue;
      return require(t);
    } catch { /* next */ }
  }
  return null;
}
