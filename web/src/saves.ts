// Save export and import. Saves live in the engine's own IndexedDB databases (Emscripten's
// IDBFS format: one database per game folder, store "FILE_DATA", keyed by file path, values
// { timestamp: Date, mode: number, contents?: typed array }). A save file holds those entries
// for one or more games, as gzip-compressed JSON. Imports are checked strictly: only known
// games, only that game's own databases, only paths inside them.

import { GAMES, type GameProfile, saveDatabases } from "./catalog";

const FORMAT = "wasmr-saves";
const VERSION = 1;
const STORE = "FILE_DATA";
const IDBFS_VERSION = 21;
const MAX_BYTES = 512 * 1024 * 1024;
export const SAVE_EXTENSION = ".wasmrsave";

type ArrayKind = "Int8Array" | "Uint8Array";
export interface SaveEntry {
  path: string;
  mode: number;
  timestamp: number;
  contents?: string; // base64
  kind?: ArrayKind;
}
export interface SaveDatabase {
  name: string;
  entries: SaveEntry[];
}
export interface GameSaves {
  id: string;
  title: string;
  databases: SaveDatabase[];
}
export interface SaveFile {
  format: typeof FORMAT;
  version: typeof VERSION;
  exported: string;
  games: GameSaves[];
}

/** A save file that can't be used; the message is shown to the player. */
export class SaveFileError extends Error {}

// ------------------------------------------------------------ encoding (pure)

export function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function fromBase64(text: string): Uint8Array {
  const bin = atob(text);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Check a parsed save file. Throws SaveFileError with a message for the player. */
export function validateSaveFile(data: unknown, games: GameProfile[] = GAMES): SaveFile {
  const bad = (why: string) => new SaveFileError(`This isn't a usable wasmr save file (${why}).`);
  if (!isObject(data) || data.format !== FORMAT) throw bad("unknown format");
  if (data.version !== VERSION)
    throw new SaveFileError("This save file comes from a newer version of wasmr. Reload the page and try again.");
  if (!Array.isArray(data.games) || data.games.length === 0) throw bad("no games in it");
  let bytes = 0;
  const seen = new Set<string>();
  for (const g of data.games) {
    if (!isObject(g) || typeof g.id !== "string") throw bad("damaged game entry");
    const game = games.find((x) => x.id === g.id);
    if (!game) throw new SaveFileError(`This save file is for a game that isn't in the library (${String(g.id).slice(0, 40)}).`);
    if (seen.has(game.id)) throw bad("a game appears twice");
    seen.add(game.id);
    const allowed = new Set(saveDatabases(game));
    if (!Array.isArray(g.databases)) throw bad("damaged game entry");
    for (const db of g.databases) {
      if (!isObject(db) || typeof db.name !== "string" || !allowed.has(db.name)) throw bad("unexpected save location");
      if (!Array.isArray(db.entries)) throw bad("damaged save location");
      for (const e of db.entries) {
        if (!isObject(e) || typeof e.path !== "string" || !(e.path === db.name || e.path.startsWith(`${db.name}/`)))
          throw bad("file outside its game");
        if (e.path.split("/").includes("..")) throw bad("file outside its game");
        if (!Number.isInteger(e.mode) || !Number.isFinite(e.timestamp)) throw bad("damaged file entry");
        if (e.contents !== undefined) {
          if (typeof e.contents !== "string" || (e.kind !== "Int8Array" && e.kind !== "Uint8Array")) throw bad("damaged file entry");
          bytes += Math.floor((e.contents.length * 3) / 4);
          if (bytes > MAX_BYTES) throw bad("too large");
        }
      }
    }
  }
  return data as unknown as SaveFile;
}

export async function encodeSaveFile(file: SaveFile): Promise<Blob> {
  const json = new Blob([JSON.stringify(file)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Blob([await new Response(json).arrayBuffer()], { type: "application/octet-stream" });
}

export async function decodeSaveFile(blob: Blob): Promise<SaveFile> {
  if (blob.size > MAX_BYTES) throw new SaveFileError("This file is too large to be a wasmr save file.");
  let text: string;
  try {
    text = await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).text();
  } catch {
    throw new SaveFileError("This isn't a wasmr save file (it can't be opened).");
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new SaveFileError("This isn't a usable wasmr save file (damaged contents).");
  }
  return validateSaveFile(data);
}

export function saveFileName(games: GameProfile[], date = new Date()): string {
  const day = date.toISOString().slice(0, 10);
  const label = games.length === 1 ? `${games[0].title} saves` : "wasmr saves";
  return `${label.replace(/[\\/:*?"<>|]/g, "")} ${day}${SAVE_EXTENSION}`;
}

// ------------------------------------------------------------ IndexedDB

const request = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

async function databaseExists(name: string): Promise<boolean> {
  return (await indexedDB.databases()).some((d) => d.name === name);
}

async function readDatabase(name: string): Promise<SaveDatabase | null> {
  if (!(await databaseExists(name))) return null;
  const db = await request(indexedDB.open(name));
  try {
    if (!db.objectStoreNames.contains(STORE)) return null;
    const store = db.transaction(STORE, "readonly").objectStore(STORE);
    const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
    const entries: SaveEntry[] = keys.map((key, i) => {
      const v = values[i] as { timestamp?: Date; mode?: number; contents?: ArrayBufferView };
      const entry: SaveEntry = { path: String(key), mode: v.mode ?? 0, timestamp: v.timestamp?.getTime() ?? 0 };
      if (v.contents) {
        entry.kind = v.contents instanceof Int8Array ? "Int8Array" : "Uint8Array";
        entry.contents = toBase64(new Uint8Array(v.contents.buffer, v.contents.byteOffset, v.contents.byteLength));
      }
      return entry;
    });
    return entries.length ? { name, entries } : null;
  } finally {
    db.close();
  }
}

async function writeDatabase(save: SaveDatabase): Promise<void> {
  const open = indexedDB.open(save.name, IDBFS_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE).createIndex("timestamp", "timestamp", { unique: false });
  };
  const db = await request(open);
  try {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    store.clear();
    for (const e of save.entries) {
      const value: { timestamp: Date; mode: number; contents?: Int8Array | Uint8Array } = {
        timestamp: new Date(e.timestamp),
        mode: e.mode,
      };
      if (e.contents !== undefined) {
        const bytes = fromBase64(e.contents);
        value.contents = e.kind === "Int8Array" ? new Int8Array(bytes.buffer) : bytes;
      }
      store.put(value, e.path);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Saves of the given games that have any; games without saves are left out. */
export async function collectSaves(games: GameProfile[]): Promise<GameSaves[]> {
  const out: GameSaves[] = [];
  for (const game of games) {
    const databases = (await Promise.all(saveDatabases(game).map(readDatabase))).filter((d): d is SaveDatabase => d !== null);
    if (databases.length) out.push({ id: game.id, title: game.title, databases });
  }
  return out;
}

export async function exportSaves(games: GameProfile[]): Promise<{ blob: Blob; name: string; games: GameSaves[] } | null> {
  const saved = await collectSaves(games);
  if (!saved.length) return null;
  const blob = await encodeSaveFile({ format: FORMAT, version: VERSION, exported: new Date().toISOString(), games: saved });
  return { blob, name: saveFileName(games), games: saved };
}

/** Replace the saves of every game in the file (each game's own databases only). */
export async function restoreSaves(file: SaveFile): Promise<void> {
  for (const g of file.games) {
    const game = GAMES.find((x) => x.id === g.id);
    if (!game) continue;
    for (const name of saveDatabases(game)) {
      const db = g.databases.find((d) => d.name === name);
      await writeDatabase(db ?? { name, entries: [] });
    }
  }
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
