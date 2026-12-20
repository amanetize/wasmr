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
/** Largest decompressed save file: base64 makes contents a third larger, plus the JSON around them. */
const MAX_TEXT = Math.ceil(MAX_BYTES * 1.4);
const TYPE_BITS = 0o170000;
const FOLDER = 0o040000;
const FILE = 0o100000;
/** The latest time a JavaScript Date can hold. */
const MAX_TIME = 8.64e15;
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

/**
 * The play page holds a shared Web Lock per game while that game runs. A running engine keeps
 * its saves in memory and writes them back over anything restored meanwhile, so other pages
 * check the lock before they change a game's saves.
 */
export const playLockName = (id: string) => `wasmr-play-${id}`;

/** Hold the play lock for a game while this page is shown. */
export function holdPlayLock(id: string): void {
  if (!navigator.locks) return;
  const hold = () =>
    navigator.locks
      .request(
        playLockName(id),
        { mode: "shared" },
        () => new Promise<void>((release) => addEventListener("pagehide", () => release(), { once: true })),
      )
      .catch(() => {});
  void hold();
  addEventListener("pageshow", (e) => {
    if (e.persisted) void hold();
  });
}

/** The games, of those given, that are running in a tab of this browser. */
export async function gamesPlaying(ids: string[]): Promise<string[]> {
  if (!navigator.locks?.query) return [];
  try {
    const { held = [], pending = [] } = await navigator.locks.query();
    const names = new Set([...held, ...pending].map((l) => l.name));
    return ids.filter((id) => names.has(playLockName(id)));
  } catch {
    return [];
  }
}

/** True if any game is running in a tab of this browser. */
export async function anyGamePlaying(): Promise<boolean> {
  return (await gamesPlaying(GAMES.map((g) => g.id))).length > 0;
}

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

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const isBase64 = (text: string) => text.length % 4 === 0 && BASE64.test(text);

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
    g.title = game.title;
    const allowed = new Set(saveDatabases(game));
    if (!Array.isArray(g.databases)) throw bad("damaged game entry");
    for (const db of g.databases) {
      if (!isObject(db) || typeof db.name !== "string" || !allowed.has(db.name)) throw bad("unexpected save location");
      if (!Array.isArray(db.entries)) throw bad("damaged save location");
      const paths = new Set<string>();
      for (const e of db.entries) {
        if (!isObject(e) || typeof e.path !== "string" || !(e.path === db.name || e.path.startsWith(`${db.name}/`)))
          throw bad("file outside its game");
        const inside = e.path.slice(db.name.length + 1);
        if (e.path !== db.name && inside.split("/").some((part) => part === "" || part === "." || part === ".."))
          throw bad("file outside its game");
        if (paths.has(e.path)) throw bad("a file appears twice");
        paths.add(e.path);
        const type = typeof e.mode === "number" ? e.mode & TYPE_BITS : -1;
        if (!Number.isInteger(e.mode) || (e.mode as number) < 0 || (type !== FOLDER && type !== FILE)) throw bad("damaged file entry");
        if (typeof e.timestamp !== "number" || !(e.timestamp >= 0 && e.timestamp <= MAX_TIME)) throw bad("damaged file entry");
        if ((type === FILE) !== (e.contents !== undefined)) throw bad("damaged file entry");
        if (e.contents !== undefined) {
          if (typeof e.contents !== "string" || (e.kind !== "Int8Array" && e.kind !== "Uint8Array")) throw bad("damaged file entry");
          if (!isBase64(e.contents)) throw bad("damaged file contents");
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

export async function decodeSaveFile(blob: Blob, maxText = MAX_TEXT): Promise<SaveFile> {
  const tooLarge = () => new SaveFileError("This file is too large to be a wasmr save file.");
  if (blob.size > MAX_BYTES) throw tooLarge();
  // Read the decompressed text in chunks and stop at the limit: a small file can expand a thousandfold.
  const reader = blob.stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder();
  const parts: string[] = [];
  let size = 0;
  let text: string;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxText) {
        await reader.cancel().catch(() => {});
        throw tooLarge();
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
    parts.push(decoder.decode());
    text = parts.join("");
  } catch (e) {
    if (e instanceof SaveFileError) throw e;
    if (e instanceof RangeError) throw tooLarge();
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

/**
 * Open a database only if it exists. Opening a missing one would create it, so the upgrade that
 * creation needs is aborted, which leaves nothing behind, and the result is null.
 */
export function openExisting(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    const req = indexedDB.open(name);
    req.onupgradeneeded = () => req.transaction?.abort();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function readDatabase(name: string): Promise<SaveDatabase | null> {
  const db = await openExisting(name);
  if (!db) return null;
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

/** One file as IDBFS stores it. */
interface StoredValue {
  timestamp: Date;
  mode: number;
  contents?: Int8Array | Uint8Array;
}
/** A save database ready to write: every entry already decoded. */
export interface PreparedDatabase {
  name: string;
  values: [path: string, value: StoredValue][];
}

/**
 * Decode every database a restore will write, before anything is written. Each game in the file
 * gets all of its own databases: those missing from the file are written empty.
 */
export function prepareRestore(file: SaveFile, games: GameProfile[] = GAMES): PreparedDatabase[] {
  const out: PreparedDatabase[] = [];
  for (const g of file.games) {
    const game = games.find((x) => x.id === g.id);
    if (!game) continue;
    for (const name of saveDatabases(game)) {
      const entries = g.databases.find((d) => d.name === name)?.entries ?? [];
      const values = entries.map((e): [string, StoredValue] => {
        const value: StoredValue = { timestamp: new Date(e.timestamp), mode: e.mode };
        if (e.contents !== undefined) {
          let bytes: Uint8Array;
          try {
            bytes = fromBase64(e.contents);
          } catch {
            throw new SaveFileError("This isn't a usable wasmr save file (damaged file contents).");
          }
          value.contents = e.kind === "Int8Array" ? new Int8Array(bytes.buffer) : bytes;
        }
        return [e.path, value];
      });
      out.push({ name, values });
    }
  }
  return out;
}

/** Every stored value of a save database, or an empty list if it has none. */
async function readValues(name: string): Promise<PreparedDatabase> {
  const db = await openExisting(name);
  if (!db) return { name, values: [] };
  try {
    if (!db.objectStoreNames.contains(STORE)) return { name, values: [] };
    const store = db.transaction(STORE, "readonly").objectStore(STORE);
    const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
    return { name, values: keys.map((k, i) => [String(k), values[i] as StoredValue]) };
  } finally {
    db.close();
  }
}

/** Replace a database's contents in one transaction: either every entry is written or none is. */
async function writeDatabase(save: PreparedDatabase): Promise<void> {
  const open = indexedDB.open(save.name, IDBFS_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE).createIndex("timestamp", "timestamp", { unique: false });
  };
  const db = await request(open);
  try {
    const tx = db.transaction(STORE, "readwrite");
    const done = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error("aborted"));
    });
    try {
      const store = tx.objectStore(STORE);
      store.clear();
      for (const [path, value] of save.values) store.put(value, path);
    } catch (e) {
      tx.abort();
      await done.catch(() => {});
      throw e;
    }
    await done;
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

/**
 * Replace the saves of every game in the file (each game's own databases only). Refused while one
 * of those games runs in another tab. Everything is decoded first; if a database then fails to
 * write, the ones already written are put back.
 */
export async function restoreSaves(file: SaveFile): Promise<void> {
  const prepared = prepareRestore(file);
  const playing = await gamesPlaying(file.games.map((g) => g.id));
  if (playing.length) {
    const titles = playing.map((id) => GAMES.find((g) => g.id === id)?.title ?? id).join(" and ");
    throw new SaveFileError(`Close the tab where ${titles} is running, then try again. Nothing was changed.`);
  }
  const before = await Promise.all(prepared.map((d) => readValues(d.name)));
  const written: PreparedDatabase[] = [];
  try {
    for (const d of prepared) {
      await writeDatabase(d);
      written.push(d);
    }
  } catch {
    for (const d of written) await writeDatabase(before[prepared.indexOf(d)]).catch(() => {});
    throw new SaveFileError("The saves couldn't be restored, so your current saves were kept. Try again.");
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
