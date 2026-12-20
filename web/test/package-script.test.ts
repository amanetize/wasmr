import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const script = join(root, "scripts/package.mjs");

type Item = { file: string; sha256: string; source: string };

function catalog(): Item[] {
  const items: Item[] = [JSON.parse(readFileSync(join(root, "web/src/runtime.json"), "utf8"))];
  for (const name of readdirSync(join(root, "profiles")).filter((n) => n.endsWith(".json"))) {
    items.push(JSON.parse(readFileSync(join(root, "profiles", name), "utf8")).package);
  }
  return items;
}

const run = (...args: string[]) => execFileSync(process.execPath, [script, ...args], { encoding: "utf8" });

const temps: string[] = [];
function temp(): string {
  const dir = mkdtempSync(join(tmpdir(), "wasmr-package-"));
  temps.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("scripts/package.mjs", () => {
  it("--hashes lists every catalog file with its SHA-256, sorted, and packages nothing", () => {
    const out = temp();
    const lines = run("--hashes", "--out", out).trim().split("\n");
    const expected = catalog()
      .map((i) => `${i.sha256}  ${i.file}`)
      .sort();
    expect(lines).toEqual(expected);
    expect(readdirSync(out)).toEqual([]);
  });

  it("--prune deletes cached downloads that no catalog file names and keeps the rest", () => {
    const items = catalog();
    const cache = temp();
    const out = temp();
    // Finished manifests for every item, so the script packages nothing and needs no download.
    for (const item of items) {
      const dir = join(out, item.sha256.slice(0, 16));
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "manifest.json"), JSON.stringify({ sha256: item.sha256, pieceSize: 16 * 1024 * 1024, pieces: [] }));
    }
    const kept = basename(new URL(items[0].source).pathname);
    writeFileSync(join(cache, kept), "x");
    writeFileSync(join(cache, "removed-game.zip"), "x");
    writeFileSync(join(cache, `${kept}.part`), "x");
    run("--prune", "--cache", cache, "--out", out);
    expect(existsSync(join(cache, kept))).toBe(true);
    expect(existsSync(join(cache, "removed-game.zip"))).toBe(false);
    expect(existsSync(join(cache, `${kept}.part`))).toBe(false);
  });
});
