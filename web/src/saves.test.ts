import { afterEach, describe, expect, it, vi } from "vitest";
import { GAMES, saveDatabases } from "./catalog";
import {
  decodeSaveFile,
  encodeSaveFile,
  fromBase64,
  gamesPlaying,
  prepareRestore,
  restoreSaves,
  SaveFileError,
  saveFileName,
  toBase64,
  validateSaveFile,
} from "./saves";

const game = GAMES.find((g) => g.id === "halflife")!;
const [root] = saveDatabases(game);
const good = () => ({
  format: "wasmr-saves",
  version: 1,
  exported: "2026-12-19T00:00:00.000Z",
  games: [
    {
      id: game.id,
      title: game.title,
      databases: [
        {
          name: root,
          entries: [
            {
              path: `${root}/save/slot1.sav`,
              mode: 33188,
              timestamp: 1,
              contents: toBase64(new Uint8Array([1, 2, 3])),
              kind: "Uint8Array",
            },
          ],
        },
      ],
    },
  ],
});

describe("save files", () => {
  it("round-trips through gzip", async () => {
    const back = await decodeSaveFile(await encodeSaveFile(good() as never));
    expect(back).toEqual(good());
    expect([...fromBase64(back.games[0].databases[0].entries[0].contents!)]).toEqual([1, 2, 3]);
  });
  it("accepts a valid file", () => {
    expect(validateSaveFile(good()).games[0].id).toBe("halflife");
  });
  it("rejects unknown games, foreign databases and paths outside the game", () => {
    const cases: ((f: ReturnType<typeof good>) => void)[] = [
      (f) => (f.games[0].id = "nope"),
      (f) => (f.games[0].databases[0].name = "/root/app/OtherGame.zip"),
      (f) => (f.games[0].databases[0].entries[0].path = "/root/app/OtherGame.zip/x"),
      (f) => (f.games[0].databases[0].entries[0].path = `${root}/../../x`),
      (f) => ((f as { format: string }).format = "zip"),
      (f) => (f.games[0].databases[0].entries[0].kind = "Float64Array"),
      (f) => (f.games[0].databases[0].entries[0].contents = "!!!not base64"),
      (f) => (f.games[0].databases[0].entries[0].contents = "AQID="),
    ];
    for (const mutate of cases) {
      const f = good();
      mutate(f);
      expect(() => validateSaveFile(f)).toThrow(SaveFileError);
    }
  });
  it("decodes every entry of every database before a restore writes anything", () => {
    const prepared = prepareRestore(validateSaveFile(good()));
    expect(prepared.map((d) => d.name)).toEqual(saveDatabases(game));
    const [path, value] = prepared[0].values[0];
    expect(path).toBe(`${root}/save/slot1.sav`);
    expect([...(value.contents ?? [])]).toEqual([1, 2, 3]);
    expect(value.timestamp.getTime()).toBe(1);
    expect(prepared.slice(1).every((d) => d.values.length === 0)).toBe(true);
  });
  it("refuses to prepare a restore whose contents can't be decoded", () => {
    const f = good();
    f.games[0].databases[0].entries.push({ ...f.games[0].databases[0].entries[0], path: `${root}/b`, contents: "!!!!" });
    expect(() => prepareRestore(f as never)).toThrow(SaveFileError);
  });
  it("rejects files that aren't gzip JSON", async () => {
    await expect(decodeSaveFile(new Blob(["hello"]))).rejects.toThrow(SaveFileError);
  });
  it("names files after the game and date", () => {
    expect(saveFileName([game], new Date("2026-12-19T10:00:00Z"))).toBe("Half-Life: Uplink saves 2026-12-19.wasmrsave".replace(":", ""));
    expect(saveFileName(GAMES, new Date("2026-12-19T10:00:00Z"))).toBe("wasmr saves 2026-12-19.wasmrsave");
  });
});

describe("play lock", () => {
  afterEach(() => vi.unstubAllGlobals());
  const lockedFor = (...ids: string[]) =>
    vi.stubGlobal("navigator", {
      locks: { query: async () => ({ held: ids.map((id) => ({ name: `wasmr-play-${id}`, mode: "shared" })), pending: [] }) },
    });

  it("lists the games running in another tab", async () => {
    lockedFor("halflife");
    expect(await gamesPlaying(["halflife", "caesar3"])).toEqual(["halflife"]);
  });
  it("refuses a restore while one of its games is running, before touching any database", async () => {
    lockedFor("halflife");
    vi.stubGlobal("indexedDB", undefined);
    await expect(restoreSaves(validateSaveFile(good()))).rejects.toThrow(/Close the tab where Half-Life/);
  });
  it("treats a browser without Web Locks as nothing running", async () => {
    vi.stubGlobal("navigator", {});
    expect(await gamesPlaying(["halflife"])).toEqual([]);
  });
});
