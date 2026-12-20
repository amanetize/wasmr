import { afterEach, describe, expect, it, vi } from "vitest";
import { GAMES, gameFile, piecesUrl, RUNTIME_FILE, saveDatabases } from "./catalog";
import { leftoverPaths } from "./packages";
import { leftoverDatabases, othersInstalled, planBytes, type StorageSummary, savesBytes } from "./storage";

const [a, b, c] = GAMES;
const summary: StorageSummary = {
  runtime: 216_597_433,
  games: new Map([
    [a.id, { gameFiles: 100, saves: 10, hasSaves: true }],
    [b.id, { gameFiles: 200, saves: 0, hasSaves: false }],
    [c.id, { gameFiles: 0, saves: 5, hasSaves: true }],
  ]),
  usage: null,
  quota: null,
  persisted: null,
};

describe("planBytes", () => {
  it("adds only what is ticked", () => {
    expect(planBytes({ games: [a], gameFiles: true, saves: false, runtime: false }, summary)).toBe(100);
    expect(planBytes({ games: [a, c], gameFiles: true, saves: true, runtime: false }, summary)).toBe(115);
    expect(planBytes({ games: [b], gameFiles: false, saves: false, runtime: true }, summary)).toBe(216_597_433);
  });
});

describe("othersInstalled", () => {
  it("counts other games whose files are stored (they still need the runtime)", () => {
    expect(othersInstalled(summary, [a.id])).toBe(1);
    expect(othersInstalled(summary, [a.id, b.id])).toBe(0);
  });
});

describe("savesBytes", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("measures a missing database without creating or deleting one", async () => {
    // A browser without indexedDB.databases(): opening a missing database starts an upgrade.
    const aborted: string[] = [];
    const deleteDatabase = vi.fn();
    vi.stubGlobal("indexedDB", {
      deleteDatabase,
      open(name: string) {
        const req = {
          transaction: { abort: () => aborted.push(name) },
          onupgradeneeded: null as null | (() => void),
          onsuccess: null as null | (() => void),
          onerror: null as null | (() => void),
          result: { close() {}, objectStoreNames: [] },
        };
        queueMicrotask(() => {
          req.onupgradeneeded?.();
          if (aborted.includes(name)) req.onerror?.();
          else req.onsuccess?.();
        });
        return req;
      },
    });
    expect(await savesBytes(a)).toEqual({ bytes: 0, exists: false });
    expect(aborted.length).toBeGreaterThan(0);
    expect(deleteDatabase).not.toHaveBeenCalled();
  });
});

describe("leftovers", () => {
  it("finds save databases that no current game owns", () => {
    const mine = saveDatabases(a);
    const names = [...mine, "/root/overlay/web-nfshp2.zip", "/d_drive/app/old-game.zip", "wasmr-other", "/root/overlay/x/y"];
    expect(leftoverDatabases(names)).toEqual(["/root/overlay/web-nfshp2.zip", "/d_drive/app/old-game.zip"]);
  });
  it("finds stored files and pieces that no current game uses", () => {
    const keep = [RUNTIME_FILE, gameFile(a)];
    const files = [RUNTIME_FILE.url, gameFile(a).url, "/engine/removed-game.zip"];
    const pieces = [`${piecesUrl(gameFile(a))}00.bin`, "/packages/0123456789abcdef/00.bin"];
    expect(leftoverPaths(files, pieces, keep)).toEqual({
      files: ["/engine/removed-game.zip"],
      pieces: ["/packages/0123456789abcdef/00.bin"],
    });
  });
});
