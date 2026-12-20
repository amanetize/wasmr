// Downloads game files with progress into Cache Storage. Each file is hosted as pieces of
// 16 MiB or less (scripts/package.mjs); pieces download three at a time, are checked against
// their SHA-256, and are kept as they finish, so an interrupted download resumes. When all
// pieces are in, they are joined into the original file, which the service worker
// (sw.template.js) serves to the engine.

import { type PackageFile, piecesUrl } from "./catalog";
import { readObjectMap } from "./local";
import { anyGamePlaying } from "./saves";
import { GAMES_CACHE, PIECES_CACHE } from "./version";

export type FileSpec = PackageFile;

// Which version of each stored file is on this computer, so "Update available" can be shown.
const INSTALLED_KEY = "wasmr.installed";
type Installed = Record<string, { version: string; at: number }>;
function readInstalled(): Installed {
  return readObjectMap<{ version: string; at: number }>(INSTALLED_KEY);
}
function writeInstalled(v: Installed): void {
  localStorage.setItem(INSTALLED_KEY, JSON.stringify(v));
}
export function installedVersion(url: string): string | null {
  return readInstalled()[url]?.version ?? null;
}

const PARALLEL = 3;

export interface Manifest {
  file: string;
  bytes: number;
  sha256: string;
  pieceSize: number;
  pieces: { name: string; bytes: number; sha256: string }[];
}

/** This browser keeps no service worker or Cache Storage, so pieces can't be joined for the engine. */
export class StorageUnavailableError extends Error {}

async function sha256Hex(data: BufferSource): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface Progress {
  label: string;
  loaded: number;
  total: number;
  bytesPerSecond: number;
}

let storageReady: Promise<boolean> | null = null;

/**
 * Register the service worker that serves stored games to the engine.
 * Resolves false where the browser blocks it (private windows, some privacy
 * settings, embedded browsers): games still play, but are not kept for next time.
 */
export function registerServiceWorker(): Promise<boolean> {
  storageReady ??= (async () => {
    try {
      if (!("serviceWorker" in navigator) || !("caches" in self)) return false;
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      watchForUpdates(reg);
      await navigator.serviceWorker.ready;
      await adoptLegacyCaches();
      // Ask the browser not to evict stored games and saves. A false answer is fine.
      try {
        await navigator.storage?.persist?.();
      } catch {
        /* optional */
      }
      return true;
    } catch (e) {
      console.warn("[wasmr] offline storage unavailable:", e);
      return false;
    }
  })();
  return storageReady;
}

/**
 * Earlier versions kept games in "wasmr-v1-…" caches. Copy their game files and pieces into
 * the current caches so nothing downloads again. Copy only: an older service worker may still
 * be reading them; the new one deletes them once it takes over (sw.template.js).
 */
async function adoptLegacyCaches(): Promise<void> {
  const games = await caches.open(GAMES_CACHE);
  const pieces = await caches.open(PIECES_CACHE);
  for (const key of await caches.keys()) {
    if (!key.startsWith("wasmr-v1-")) continue;
    const old = await caches.open(key);
    for (const req of await old.keys()) {
      const path = new URL(req.url).pathname;
      const target = path.endsWith(".zip") ? games : path.startsWith("/packages/") ? pieces : null;
      if (!target || (await target.match(path))) continue;
      const res = await old.match(req);
      if (res) await target.put(path, res);
    }
  }
}

/**
 * Before a game starts, make sure the newest service worker is in charge, so the engine files
 * it serves match this page. Nothing is running yet, so switching now interrupts nothing.
 */
export async function useLatestWorker(): Promise<void> {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return;
  await reg.update().catch(() => {});
  const next = reg.installing ?? reg.waiting;
  if (!next) return;
  if (next.state === "installing") {
    await new Promise<void>((resolve) => {
      const done = () => next.state !== "installing" && resolve();
      next.addEventListener("statechange", done);
      setTimeout(resolve, 10_000);
    });
  }
  if (next.state !== "installed") return;
  // A game in another tab is served by the current worker; leave the switch to the reload prompt.
  if (await anyGamePlaying()) return;
  const switched = new Promise<void>((resolve) => {
    navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true });
    setTimeout(resolve, 10_000);
  });
  next.postMessage({ type: "SKIP_WAITING" });
  await switched;
}

// ------------------------------------------------------------ site updates
let waiting: ServiceWorker | null = null;
const updateListeners: (() => void)[] = [];

function announce(worker: ServiceWorker): void {
  waiting = worker;
  for (const fn of updateListeners) fn();
}

function watchForUpdates(reg: ServiceWorkerRegistration): void {
  if (reg.waiting && navigator.serviceWorker.controller) announce(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const next = reg.installing;
    next?.addEventListener("statechange", () => {
      // "installed" with a controller present means an older version is running this page.
      if (next.state === "installed" && navigator.serviceWorker.controller) announce(next);
    });
  });
  // Check for a new version when the tab comes back into view.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void reg.update().catch(() => {});
  });
}

/** Call `fn` when a new version of the site is ready to take over. */
export function onUpdateReady(fn: () => void): void {
  updateListeners.push(fn);
  if (waiting) fn();
}

/** Let the new version take over, then reload once it controls the page. */
export function applyUpdate(): void {
  if (!waiting) {
    location.reload();
    return;
  }
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
  waiting.postMessage({ type: "SKIP_WAITING" });
}

export async function isCached(url: string): Promise<boolean> {
  if (!(await registerServiceWorker())) return false;
  const cache = await caches.open(GAMES_CACHE);
  return (await cache.match(url)) !== undefined;
}

export async function cachedBytes(files: FileSpec[]): Promise<number> {
  let total = 0;
  for (const f of files) if (await isCached(f.url)) total += f.bytes;
  return total;
}

/** Download every missing file. Reports combined progress across all files. */
export async function ensureFiles(files: FileSpec[], onProgress: (p: Progress) => void, signal?: AbortSignal): Promise<void> {
  if (!(await registerServiceWorker())) throw new StorageUnavailableError("Cache Storage unavailable");
  const cache = await caches.open(GAMES_CACHE);
  const pieceCache = await caches.open(PIECES_CACHE);
  const missing: FileSpec[] = [];
  for (const f of files) if (!(await cache.match(f.url))) missing.push(f);
  const total = missing.reduce((n, f) => n + f.bytes, 0);
  let done = 0; // bytes of earlier files in this call, or of pieces kept from an earlier attempt
  let fetched = 0; // bytes downloaded in this call, for the speed
  const started = performance.now();
  const report = (label: string, inFlight: number) => {
    const secs = (performance.now() - started) / 1000;
    const speed = secs > 0.5 ? (fetched + inFlight) / secs : 0;
    onProgress({ label, loaded: done + inFlight, total, bytesPerSecond: speed });
  };

  for (const f of missing) {
    const base = piecesUrl(f);
    const res = await fetch(`${base}manifest.json`, { signal });
    if (!res.ok) throw new Error(`Download failed: ${f.label} (manifest ${res.status})`);
    const manifest = (await res.json()) as Manifest;
    if (manifest.sha256 !== f.sha256) throw new Error(`Download failed: ${f.label} (manifest mismatch)`);

    const todo: Manifest["pieces"] = [];
    for (const p of manifest.pieces) {
      if (await pieceCache.match(base + p.name)) done += p.bytes;
      else todo.push(p);
    }
    report(f.label, 0);

    const inFlight = new Map<string, number>();
    const sumInFlight = () => [...inFlight.values()].reduce((a, b) => a + b, 0);
    const worker = async () => {
      for (let p = todo.shift(); p; p = todo.shift()) {
        const url = base + p.name;
        const body = await downloadPiece(url, p, signal, (n) => {
          inFlight.set(url, n);
          report(f.label, sumInFlight());
        });
        await pieceCache.put(url, new Response(body, { headers: { "Content-Type": "application/octet-stream" } }));
        inFlight.delete(url);
        done += p.bytes;
        fetched += p.bytes;
        report(f.label, sumInFlight());
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, todo.length) }, worker));

    // Join the pieces. Blobs read from Cache Storage stay on disk, so this doesn't load
    // the whole file into memory.
    const parts: Blob[] = [];
    for (const p of manifest.pieces) {
      const hit = await pieceCache.match(base + p.name);
      if (!hit) throw new Error(`Download failed: ${f.label} (piece ${p.name} missing)`);
      parts.push(await hit.blob());
    }
    const joined = new Blob(parts, { type: "application/zip" });
    if (joined.size !== f.bytes) throw new Error(`Download failed: ${f.label} (size ${joined.size})`);
    await cache.put(f.url, new Response(joined, { headers: { "Content-Type": "application/zip", "Content-Length": String(f.bytes) } }));
    for (const p of manifest.pieces) await pieceCache.delete(base + p.name);
    writeInstalled({ ...readInstalled(), [f.url]: { version: f.version, at: Date.now() } });
  }
}

/** Fetch one piece, reporting bytes as they arrive, and check it against its SHA-256. */
async function downloadPiece(
  url: string,
  piece: Manifest["pieces"][number],
  signal: AbortSignal | undefined,
  onBytes: (n: number) => void,
): Promise<Blob> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let n = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        n += value.byteLength;
        onBytes(n);
      }
      const blob = new Blob(chunks as BlobPart[]);
      if (blob.size !== piece.bytes || (await sha256Hex(await blob.arrayBuffer())) !== piece.sha256) {
        throw new Error(`${url}: damaged in transit`);
      }
      return blob;
    } catch (e) {
      onBytes(0);
      if (signal?.aborted || attempt >= 3) throw e;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

/** Delete stored files. Returns the bytes freed (as listed in the specs). */
export async function removeFiles(files: FileSpec[]): Promise<number> {
  if (!(await registerServiceWorker())) return 0;
  const cache = await caches.open(GAMES_CACHE);
  let freed = 0;
  const installed = readInstalled();
  for (const f of files) {
    if (await cache.delete(f.url)) freed += f.bytes;
    delete installed[f.url];
  }
  writeInstalled(installed);
  return freed;
}

/** A stored game file or piece that no current game uses. */
export interface LeftoverEntry {
  cache: string;
  path: string;
  bytes: number;
}

/**
 * Of the stored game files and pieces, those that belong to none of `keep`: files of games removed
 * from the library, older versions of a game's file, and pieces of downloads that never finished.
 */
export function leftoverPaths(files: string[], pieces: string[], keep: FileSpec[]): { files: string[]; pieces: string[] } {
  const keepFiles = new Set(keep.map((f) => f.url));
  const keepPieces = keep.map(piecesUrl);
  return {
    files: files.filter((p) => !keepFiles.has(p)),
    pieces: pieces.filter((p) => !keepPieces.some((base) => p.startsWith(base))),
  };
}

/** Stored game files and pieces that none of `keep` uses, with their sizes. */
export async function leftoverCacheEntries(keep: FileSpec[]): Promise<LeftoverEntry[]> {
  if (!(await registerServiceWorker())) return [];
  const games = await caches.open(GAMES_CACHE);
  const pieces = await caches.open(PIECES_CACHE);
  const paths = async (c: Cache) => (await c.keys()).map((r) => new URL(r.url).pathname);
  const found = leftoverPaths(await paths(games), await paths(pieces), keep);
  const out: LeftoverEntry[] = [];
  for (const [name, cache, list] of [
    [GAMES_CACHE, games, found.files],
    [PIECES_CACHE, pieces, found.pieces],
  ] as const) {
    for (const path of list) {
      const res = await cache.match(path);
      const length = Number(res?.headers.get("Content-Length"));
      out.push({ cache: name, path, bytes: length > 0 ? length : ((await res?.blob())?.size ?? 0) });
    }
  }
  return out;
}

/** Delete leftover game files and pieces, and forget their installed versions. */
export async function removeCacheEntries(entries: LeftoverEntry[]): Promise<void> {
  if (!entries.length || !(await registerServiceWorker())) return;
  const installed = readInstalled();
  for (const e of entries) {
    await (await caches.open(e.cache)).delete(e.path);
    delete installed[e.path];
  }
  writeInstalled(installed);
}

/** A stored file whose version differs from the catalogue's is out of date. */
export async function updateAvailable(f: FileSpec): Promise<boolean> {
  if (!(await isCached(f.url))) return false;
  const v = installedVersion(f.url);
  return v !== null && v !== f.version;
}

export type VerifyResult = "ok" | "missing" | "damaged";

/** Check a stored file against its SHA-256. Reads the whole file, so allow a few seconds per 100 MB. */
export async function verifyFile(f: FileSpec): Promise<VerifyResult> {
  if (!(await registerServiceWorker())) return "missing";
  const cache = await caches.open(GAMES_CACHE);
  const res = await cache.match(f.url);
  if (!res) return "missing";
  return (await sha256Hex(await res.arrayBuffer())) === f.sha256 ? "ok" : "damaged";
}
