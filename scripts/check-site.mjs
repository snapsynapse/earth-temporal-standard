#!/usr/bin/env node
// Static checks on the served tree (docs/). Deterministic, no network.
// Run: node scripts/check-site.mjs
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = join(ROOT, "docs");
const SITE = "https://snapsynapse.github.io/earth-temporal-standard/";
const problems = [];
const fail = (m) => problems.push(m);
const read = (p) => readFileSync(join(DOCS, p), "utf8");

// 1. Hosted-tier files (Repo Standards layout and hygiene matrices)
for (const f of ["index.html", "404.html", "favicon.svg", "site.webmanifest", "robots.txt", "sitemap.xml", ".nojekyll", "imgs/og.png"]) {
  if (!existsSync(join(DOCS, f))) fail(`docs/${f} missing`);
}
if (!existsSync(join(ROOT, "imgs/og.png"))) fail("imgs/og.png missing");
else if (!readFileSync(join(ROOT, "imgs/og.png")).equals(readFileSync(join(DOCS, "imgs/og.png")))) {
  fail("imgs/og.png and docs/imgs/og.png differ");
}

// 2. OG image is a 1200x630 PNG (IHDR width/height at bytes 16-23)
const png = readFileSync(join(DOCS, "imgs/og.png"));
if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) {
  fail(`og.png is ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}, want 1200x630`);
}

// 3. One canonical URL everywhere
const html = read("index.html");
const attr = (re) => (html.match(re) || [])[1];
if (attr(/<link rel="canonical" href="([^"]+)"/) !== SITE) fail("canonical link differs from site URL");
if (attr(/<meta property="og:url" content="([^"]+)"/) !== SITE) fail("og:url differs from site URL");
if (attr(/<meta property="og:image" content="([^"]+)"/) !== SITE + "imgs/og.png") fail("og:image differs");
if (!read("sitemap.xml").includes(`<loc>${SITE}</loc>`)) fail("sitemap.xml loc differs");
if (!read("robots.txt").includes(`Sitemap: ${SITE}sitemap.xml`)) fail("robots.txt Sitemap differs");
if (/https?:\/\/www\./.test(html)) fail("www. URL in index.html");
try { JSON.parse(read("site.webmanifest")); } catch { fail("site.webmanifest is not valid JSON"); }

// 4. Every local href/src in the pages exists
for (const page of ["index.html"]) {
  for (const [, ref] of read(page).matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
    if (/^(https?:|mailto:)/.test(ref) || ref === "./") continue;
    if (!existsSync(join(DOCS, ref))) fail(`${page} references missing ${ref}`);
  }
}

// 5. The page makes no network calls: no remote scripts, styles, fonts,
//    imports, fetch or beacons. Plain <a> links and meta URLs are fine.
const files = readdirSync(DOCS, { recursive: true })
  .filter((f) => [".html", ".js", ".css"].includes(extname(f)) && statSync(join(DOCS, f)).isFile());
for (const f of files) {
  const t = read(f);
  const bad = [
    [/<script[^>]+src="https?:/i, "remote script"],
    [/<link[^>]+rel="(?:stylesheet|preload|preconnect|dns-prefetch)"[^>]+href="https?:/i, "remote stylesheet or hint"],
    [/@import|url\(\s*["']?https?:/i, "remote CSS resource"],
    [/\bimport\s[^;]*from\s+["']https?:/, "remote module import"],
    [/\bfetch\s*\(|XMLHttpRequest|sendBeacon|new WebSocket|EventSource/, "network API"],
    [/localStorage|sessionStorage|document\.cookie|indexedDB/, "client storage"],
  ];
  for (const [re, what] of bad) if (re.test(t)) fail(`docs/${f}: ${what}`);
}

// 6. License files and credit on the page
for (const f of ["LICENSE", "LICENSE-SPEC", "CITATION.cff"]) {
  if (!existsSync(join(ROOT, f))) fail(`${f} missing`);
}
if (!html.includes('rel="license"')) fail("page has no license link");
if (!/Earth Temporal Standard,&rdquo; sam-rogers\.com, March 21, 2021/.test(html)) fail("page Cite as doesn't credit the 2021 original");

// 7. Version shown on the page matches package.json major.minor
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const mm = pkg.version.split(".").slice(0, 2).join(".");
if (!new RegExp(`converter v${mm.replace(".", "\\.")}(?![0-9])`).test(html)) fail(`page footer doesn't show v${mm}`);
const cl = readFileSync(join(ROOT, "CHANGELOG.md"), "utf8");
if (!cl.includes(`## [${pkg.version}]`)) fail(`CHANGELOG.md has no ${pkg.version} entry`);

if (problems.length) {
  console.error(`check-site: ${problems.length} problem(s)`);
  for (const p of problems) console.error("  " + p);
  process.exit(1);
}
console.log(`check-site: docs/ ok (${files.length} source files, canonical ${SITE})`);
