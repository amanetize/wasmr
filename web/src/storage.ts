// What wasmr keeps on this computer, per game and in total, and how to remove it.
// Saves live in the engine's own IndexedDB databases (see saveDatabases in catalog.ts);
// game files live in Cache Storage (packages.ts); play history in localStorage (stats.ts).

import { GAMES, type GameProfile, gameFile, RUNTIME_FILE, saveDatabases } from "./catalog";
import { isCached, type LeftoverEntry, leftoverCacheEntries, removeCacheEntries, removeFiles } from "./packages";
import { openExisting } from "./saves";

export interface GameStorage {
  gameFiles: number; // bytes stored for this game's package (0 if not stored)
  saves: number; // bytes of saves and settings
  hasSaves: boolean;
}

export interface StorageSummary {
  runtime: number; // shared Windows runtime, 0 if not stored
  games: Map<string, GameStorage>;
  usage: number | null; // everything this site stores, as the browser counts it
  quota: number | null; // how much the browser lets this site store
  persisted: boolean | null; // true when the browser has promised not to clear it
}

async function databaseBytes(name: string): Promise<{ bytes: number; exists: boolean }> {
  const known = (await indexedDB.databases?.())?.some((d) => d.name === name);
  if (known === false) return { bytes: 0, exists: false };
  const db = await openExisting(name);
  if (!db) return { bytes: 0, exists: false };
  const stores = [...db.objectStoreNames];
  if (!stores.length) {
    db.close();
    return { bytes: 0, exists: true };
  }
  return new Promise((resolve) => {
    let bytes = 0;
    const tx = db.transaction(stores, "readonly");
    for (const s of stores) {
      const cur = tx.objectStore(s).openCursor();
      cur.onsuccess = () => {
        const c = cur.result;
        if (!c) return;
        const v = c.value as { contents?: ArrayBufferView } | undefined;
        bytes += (v?.contents?.byteLength ?? 0) + String(c.key).length;
        c.continue();
      };
    }
    tx.oncomplete = () => {
      db.close();
      resolve({ bytes, exists: true });
    };
    tx.onerror = () => {
      db.close();
      resolve({ bytes, exists: true });
    };
  });
}

export async function savesBytes(game: GameProfile): Promise<{ bytes: number; exists: boolean }> {
  let bytes = 0;
  let exists = false;
  for (const name of saveDatabases(game)) {
    const r = await databaseBytes(name);
    bytes += r.bytes;
    exists ||= r.exists && r.bytes > 0;
  }
  return { bytes, exists };
}

export async function gameStorage(game: GameProfile): Promise<GameStorage> {
  const f = gameFile(game);
  const s = await savesBytes(game);
  return { gameFiles: (await isCached(f.url)) ? f.bytes : 0, saves: s.bytes, hasSaves: s.exists };
}

export async function storageSummary(): Promise<StorageSummary> {
  const games = new Map<string, GameStorage>();
  for (const g of GAMES) games.set(g.id, await gameStorage(g));
  let usage: number | null = null;
  let quota: number | null = null;
  let persisted: boolean | null = null;
  try {
    const est = await navigator.storage?.estimate();
    usage = est?.usage ?? null;
    quota = est?.quota ?? null;
    persisted = (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    /* not available */
  }
  return { runtime: (await isCached(RUNTIME_FILE.url)) ? RUNTIME_FILE.bytes : 0, games, usage, quota, persisted };
}

/** Games other than `except` that still have game files stored (they need the runtime). */
export function othersInstalled(summary: StorageSummary, except: string[]): number {
  let n = 0;
  for (const [id, s] of summary.games) if (!except.includes(id) && s.gameFiles > 0) n++;
  return n;
}

export interface RemovePlan {
  games: GameProfile[];
  gameFiles: boolean;
  saves: boolean;
  runtime: boolean;
}

function deleteDatabase(name: string): Promise<void> {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(name);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
}

export async function removeStored(plan: RemovePlan): Promise<void> {
  if (plan.gameFiles) await removeFiles(plan.games.map(gameFile));
  if (plan.saves) for (const g of plan.games) for (const name of saveDatabases(g)) await deleteDatabase(name);
  if (plan.runtime) await removeFiles([RUNTIME_FILE]);
}

export function planBytes(plan: RemovePlan, summary: StorageSummary): number {
  let n = plan.runtime ? summary.runtime : 0;
  for (const g of plan.games) {
    const s = summary.games.get(g.id);
    if (!s) continue;
    if (plan.gameFiles) n += s.gameFiles;
    if (plan.saves) n += s.saves;
  }
  return n;
}

/** Files kept from games that are no longer in the library. */
export interface Leftovers {
  entries: LeftoverEntry[];
  databases: string[];
  bytes: number;
}

/** The engine's save database names: /root or /d_drive, then the game's mount and file. */
const SAVE_DATABASE = /^\/(root|d_drive)\/(app|overlay)\/[^/]+$/;

/** Of the browser's database names, the save databases that no current game owns. */
export function leftoverDatabases(names: string[], games: GameProfile[] = GAMES): string[] {
  const owned = new Set(games.flatMap(saveDatabases));
  return names.filter((n) => SAVE_DATABASE.test(n) && !owned.has(n));
}

/**
 * Game files, unfinished downloads and saves that belong to no game in the library, for the
 * Storage page to show as one row and remove with removeLeftovers.
 */
export async function findLeftovers(): Promise<Leftovers> {
  const entries = await leftoverCacheEntries([RUNTIME_FILE, ...GAMES.map(gameFile)]);
  let names: string[] = [];
  try {
    names = ((await indexedDB.databases?.()) ?? []).map((d) => d.name ?? "");
  } catch {
    /* listing databases is not available */
  }
  const databases = leftoverDatabases(names);
  let bytes = entries.reduce((n, e) => n + e.bytes, 0);
  for (const name of databases) bytes += (await databaseBytes(name)).bytes;
  return { entries, databases, bytes };
}

export async function removeLeftovers(found: Leftovers): Promise<void> {
  await removeCacheEntries(found.entries);
  for (const name of found.databases) await deleteDatabase(name);
}
