// What wasmr keeps on this computer, per game and in total, and how to remove it.
// Saves live in the engine's own IndexedDB databases (see saveDatabases in catalog.ts);
// game files live in Cache Storage (packages.ts); play history in localStorage (stats.ts).

import { GAMES, type GameProfile, gameFile, RUNTIME_FILE, saveDatabases } from "./catalog";
import { isCached, removeFiles } from "./packages";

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
  return new Promise((resolve) => {
    const req = indexedDB.open(name);
    let created = false;
    req.onupgradeneeded = () => {
      created = true; // it did not exist; don't leave an empty one behind
    };
    req.onerror = () => resolve({ bytes: 0, exists: false });
    req.onsuccess = () => {
      const db = req.result;
      if (created) {
        db.close();
        indexedDB.deleteDatabase(name);
        resolve({ bytes: 0, exists: false });
        return;
      }
      let bytes = 0;
      const stores = [...db.objectStoreNames];
      if (!stores.length) {
        db.close();
        resolve({ bytes: 0, exists: true });
        return;
      }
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
