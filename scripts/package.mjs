#!/usr/bin/env node
// Split the Windows runtime and every catalog game into pieces of 16 MiB or less, so they
// fit Cloudflare Pages' 25 MiB per-file limit. The browser downloads the pieces, checks
// each one, and joins them back into the original file (web/src/packages.ts).
//
// Output, per file: <out>/<first 16 hex of its SHA-256>/manifest.json and 00.bin, 01.bin, ...
// The folder name changes whenever the content does, so pieces can be cached forever.
//
// Sources are looked up locally first (--cache, games/reference, runtime/filesystems).
// With --download, missing ones are fetched from the mirror in WASMR_MIRROR first (the
// repository's "game-files" release, set by the deploy workflow), then from the profile's
// `source` URL. Every file is checked against its pinned size and SHA-256 before it is split.
//
// --prune deletes files in --cache that no catalog item names (games removed from the catalog).
// --hashes prints "<sha256>  <file>" for every catalog item, sorted, and packages nothing.
// --only <game id>[,<game id>...] packages the Windows runtime and those games only.
//
// Usage: node scripts/package.mjs --out <dir> [--cache <dir>] [--download] [--prune] [--only <ids>]
//        node scripts/package.mjs --hashes
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

export const PIECE_SIZE = 16 * 1024 * 1024;

const here = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const out = resolve(opt("--out", join(here, "runtime/packages")));
const cacheDir = resolve(opt("--cache", join(here, "runtime/downloads")));
const download = args.includes("--download");
const prune = args.includes("--prune");
const only = opt("--only", null)?.split(",");
if (only && prune) throw new Error("--only and --prune together would delete the other games' downloads");

async function catalog() {
  const items = [JSON.parse(await readFile(join(here, "web/src/runtime.json"), "utf8"))];
  for (const name of (await readdir(join(here, "profiles"))).filter((n) => n.endsWith(".json")).sort()) {
    const p = JSON.parse(await readFile(join(here, "profiles", name), "utf8"));
    if (only && !only.includes(p.id)) continue;
    items.push({ ...p.package, label: p.title });
  }
  if (only && items.length !== only.length + 1) throw new Error(`--only ${only.join(",")}: not every id has a profile`);
  return items;
}

async function sha256File(path) {
  const h = createHash("sha256");
  await pipeline(createReadStream(path), h);
  return h.digest("hex");
}

const sourceName = (item) => basename(new URL(item.source).pathname);

async function pruneCache(items) {
  if (!existsSync(cacheDir)) return;
  const wanted = new Set(items.map(sourceName));
  for (const entry of await readdir(cacheDir, { withFileTypes: true })) {
    if (!entry.isFile() || wanted.has(entry.name)) continue;
    await rm(join(cacheDir, entry.name));
    console.log(`  removed ${entry.name} from the download cache (not in the catalog)`);
  }
}

async function locate(item) {
  const name = sourceName(item);
  const candidates = [join(cacheDir, name), join(here, "games/reference", name), join(here, "runtime/filesystems", name)];
  for (const c of candidates) if (existsSync(c)) return c;
  if (!download) throw new Error(`${item.label}: ${name} not found locally (looked in ${candidates.join(", ")}); pass --download`);
  await mkdir(cacheDir, { recursive: true });
  const dest = join(cacheDir, name);
  const mirror = process.env.WASMR_MIRROR?.replace(/\/?$/, "/");
  const urls = [...(mirror ? [mirror + name] : []), item.source];
  const errors = [];
  for (const url of urls) {
    // Retry a few times with growing pauses: one network blip shouldn't stop a deploy.
    for (let attempt = 1; attempt <= 3; attempt++) {
      console.log(`  downloading ${url}${attempt > 1 ? ` (attempt ${attempt})` : ""}`);
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(10 * 60_000) });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        await pipeline(Readable.fromWeb(res.body), createWriteStream(`${dest}.part`));
        await rename(`${dest}.part`, dest);
        return dest;
      } catch (e) {
        errors.push(`${url}: ${e.cause?.code ?? e.message}`);
        if (attempt < 3) await new Promise((r) => setTimeout(r, 5000 * attempt));
      }
    }
  }
  throw new Error(`${item.label}: download failed (${errors.join("; ")})`);
}

async function packageOne(item) {
  const dir = join(out, item.sha256.slice(0, 16));
  const manifestPath = join(dir, "manifest.json");
  if (existsSync(manifestPath)) {
    const m = JSON.parse(await readFile(manifestPath, "utf8"));
    if (m.sha256 === item.sha256 && m.pieceSize === PIECE_SIZE) {
      console.log(`✓ ${item.label}: already split (${m.pieces.length} pieces)`);
      return m;
    }
  }
  const src = await locate(item);
  const { size } = await stat(src);
  if (size !== item.bytes) throw new Error(`${item.label}: ${src} is ${size} bytes, expected ${item.bytes}`);
  const digest = await sha256File(src);
  if (digest !== item.sha256) throw new Error(`${item.label}: ${src} has SHA-256 ${digest}, expected ${item.sha256}`);

  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const fh = await open(src, "r");
  const pieces = [];
  try {
    const buf = Buffer.allocUnsafe(PIECE_SIZE);
    for (let i = 0, offset = 0; offset < size; i++, offset += PIECE_SIZE) {
      const { bytesRead } = await fh.read(buf, 0, Math.min(PIECE_SIZE, size - offset), offset);
      const chunk = buf.subarray(0, bytesRead);
      const name = `${String(i).padStart(2, "0")}.bin`;
      await writeFile(join(dir, name), chunk);
      pieces.push({ name, bytes: bytesRead, sha256: createHash("sha256").update(chunk).digest("hex") });
    }
  } finally {
    await fh.close();
  }
  const manifest = { file: item.file, bytes: item.bytes, sha256: item.sha256, pieceSize: PIECE_SIZE, pieces };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`✓ ${item.label}: ${pieces.length} pieces`);
  return manifest;
}

const items = await catalog();
if (args.includes("--hashes")) {
  for (const line of items.map((i) => `${i.sha256}  ${i.file}`).sort()) console.log(line);
} else {
  if (prune) await pruneCache(items);
  for (const item of items) await packageOne(item);
  console.log(`Pieces in ${out}`);
}
