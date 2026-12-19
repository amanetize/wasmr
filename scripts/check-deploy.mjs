#!/usr/bin/env node
// Check a staged site against Cloudflare Pages' free-plan limits and the catalog:
// every file 25 MiB or less, under 20,000 files, at most 100 _headers rules, and
// every catalog package present with all of its pieces, and the committed engine
// matching its recorded checksums (engine/jit/SHA256SUMS).
// Usage: node scripts/check-deploy.mjs <site dir>
import { readdir, readFile, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

const MAX_FILE = 25 * 1024 * 1024;
const MAX_FILES = 20000;
const MAX_HEADER_RULES = 100;
const site = resolve(process.argv[2] ?? "");
const here = resolve(import.meta.dirname, "..");
const problems = [];

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    const info = await stat(p); // follows links, as an upload would
    if (info.isDirectory()) yield* walk(p);
    else yield { path: p, size: info.size };
  }
}

let count = 0;
let bytes = 0;
for await (const f of walk(site)) {
  count++;
  bytes += f.size;
  if (f.size > MAX_FILE) problems.push(`${relative(site, f.path)} is ${(f.size / 2 ** 20).toFixed(1)} MiB (limit 25 MiB)`);
  if (f.path.endsWith(".zip") && !(f.path.endsWith("-jit-modules.zip") && f.size === 22)) problems.push(`${relative(site, f.path)}: whole packages must not be deployed`);
}
if (count > MAX_FILES) problems.push(`${count} files (limit ${MAX_FILES})`);

const headers = await readFile(join(site, "_headers"), "utf8").catch(() => "");
const rules = headers.split("\n").filter((l) => l && !/^\s/.test(l) && !l.startsWith("#")).length;
if (!headers) problems.push("_headers missing");
if (rules > MAX_HEADER_RULES) problems.push(`${rules} _headers rules (limit ${MAX_HEADER_RULES})`);

const items = [JSON.parse(await readFile(join(here, "web/src/runtime.json"), "utf8"))];
for (const n of (await readdir(join(here, "profiles"))).filter((n) => n.endsWith(".json"))) {
  items.push(JSON.parse(await readFile(join(here, "profiles", n), "utf8")).package);
}
for (const item of items) {
  const dir = join(site, "packages", item.sha256.slice(0, 16));
  try {
    const m = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8"));
    let sum = 0;
    for (const p of m.pieces) sum += (await stat(join(dir, p.name))).size;
    if (m.sha256 !== item.sha256 || sum !== item.bytes) problems.push(`${item.file}: pieces don't add up to the catalog's file`);
  } catch {
    problems.push(`${item.file}: pieces missing in packages/${item.sha256.slice(0, 16)}/`);
  }
}

const { createHash } = await import("node:crypto");
const sums = await readFile(join(here, "engine/jit/SHA256SUMS"), "utf8").catch(() => "");
if (!sums) problems.push("engine/jit/SHA256SUMS missing");
for (const line of sums.trim().split("\n").filter(Boolean)) {
  const [hash, name] = line.split(/\s+/);
  const actual = createHash("sha256").update(await readFile(join(here, "engine/jit", name))).digest("hex");
  if (actual !== hash) problems.push(`engine/jit/${name} doesn't match SHA256SUMS`);
}

console.log(`${count} files, ${(bytes / 2 ** 20).toFixed(0)} MiB, ${rules} header rules, ${items.length} packages`);
if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  process.exit(1);
}
console.log("✓ Within Cloudflare Pages limits");
