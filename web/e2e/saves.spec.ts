import { expect, type Page, test } from "@playwright/test";
import { slow } from "./slow";

const DB = "/root/overlay/web-halflife-v56-r3.zip";

function entries(page: Page, name: string): Promise<number> {
  return page.evaluate(async (name) => {
    if (!(await indexedDB.databases()).some((d) => d.name === name)) return 0;
    const db = await new Promise<IDBDatabase | null>((r) => {
      const q = indexedDB.open(name);
      // Deleted since the check above: don't leave an empty database behind.
      q.onupgradeneeded = () => q.transaction?.abort();
      q.onsuccess = () => r(q.result);
      q.onerror = () => r(null);
    });
    if (!db) return 0;
    try {
      return await new Promise<number>((r) => {
        const q = db.transaction("FILE_DATA").objectStore("FILE_DATA").count();
        q.onsuccess = () => r(q.result);
      });
    } finally {
      db.close();
    }
  }, name);
}

/** Write `count` small files into a save database, as the engine would. */
function seed(page: Page, name: string, count: number): Promise<void> {
  return page.evaluate(
    ([name, count]) =>
      new Promise<void>((resolve, reject) => {
        const q = indexedDB.open(name as string, 21);
        q.onupgradeneeded = () => q.result.createObjectStore("FILE_DATA").createIndex("timestamp", "timestamp", { unique: false });
        q.onerror = () => reject(q.error);
        q.onsuccess = () => {
          const tx = q.result.transaction("FILE_DATA", "readwrite");
          for (let i = 0; i < (count as number); i++) {
            tx.objectStore("FILE_DATA").put({ timestamp: new Date(), mode: 33188, contents: new Uint8Array([i]) }, `${name}/seed${i}`);
          }
          tx.oncomplete = () => {
            q.result.close();
            resolve();
          };
        };
      }),
    [name, count] as const,
  );
}

function wipe(page: Page, name: string): Promise<void> {
  return page.evaluate(
    (name) =>
      new Promise<void>((r) => {
        const q = indexedDB.deleteDatabase(name);
        q.onsuccess = () => r();
        q.onblocked = () => r();
      }),
    name,
  );
}

test("saves export from a game page and import back, and restore from a full backup", async ({ page }, info) => {
  test.setTimeout(slow(240_000));
  // Play once so the engine writes its files.
  await page.goto("/play?game=halflife");
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: slow(180_000) });
  await page.waitForTimeout(3000);
  await page.goto("/game?game=halflife");
  const before = await entries(page, DB);
  expect(before).toBeGreaterThan(0);

  // Export from the game page.
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export saves" }).click();
  const file = info.outputPath("halflife.wasmrsave");
  await (await download).saveAs(file);
  expect((await download).suggestedFilename()).toMatch(/^Half-Life Uplink saves \d{4}-\d{2}-\d{2}\.wasmrsave$/);

  // Wipe, then import on the game page.
  await wipe(page, DB);
  expect(await entries(page, DB)).toBe(0);
  await page.locator("#import-file").setInputFiles(file);
  await page.getByRole("button", { name: "Replace saves" }).click();
  await expect(page.getByText("Saves imported.")).toBeVisible();
  expect(await entries(page, DB)).toBe(before);

  // Full backup from the Storage page, wipe, restore.
  await page.goto("/storage");
  const backupDl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Back up all saves" }).click();
  const backup = info.outputPath("all.wasmrsave");
  await (await backupDl).saveAs(backup);
  await wipe(page, DB);
  await page.locator("#restore-file").setInputFiles(backup);
  await page.getByRole("button", { name: "Replace saves" }).click();
  await expect(page.getByText(/^Restored saves for /)).toBeVisible();
  await expect.poll(() => entries(page, DB)).toBe(before);
});

test("a file that isn't a save file is refused with a clear message", async ({ page }, info) => {
  await page.goto("/game?game=halflife");
  const junk = info.outputPath("junk.wasmrsave");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(junk, "not a save");
  await page.locator("#import-file").setInputFiles(junk);
  await expect(page.locator("#saves-result")).toContainText("isn't a wasmr save file");
});

test("a backup with damaged contents is refused and the saves stay as they were", async ({ page }, info) => {
  await page.goto("/game?game=halflife");
  await wipe(page, DB);
  await seed(page, DB, 2);
  const entry = (path: string, contents: string) => ({ path, mode: 33188, timestamp: 1, contents, kind: "Uint8Array" });
  const damaged = {
    format: "wasmr-saves",
    version: 1,
    exported: "2026-12-20T00:00:00.000Z",
    games: [
      {
        id: "halflife",
        title: "Half-Life: Uplink",
        databases: [{ name: DB, entries: [entry(`${DB}/a`, "AQID"), entry(`${DB}/b`, "!!!")] }],
      },
    ],
  };
  const { writeFileSync } = await import("node:fs");
  const { gzipSync } = await import("node:zlib");
  const file = info.outputPath("damaged.wasmrsave");
  writeFileSync(file, gzipSync(JSON.stringify(damaged)));
  await page.locator("#import-file").setInputFiles(file);
  await expect(page.locator("#saves-result")).toContainText("damaged");
  expect(await entries(page, DB)).toBe(2);
});

test("saves can't be replaced while the game runs in another tab", async ({ page, context }, info) => {
  test.setTimeout(slow(240_000));
  await page.goto("/game?game=halflife");
  await wipe(page, DB);
  await seed(page, DB, 1);
  // The page reads its saves once on load, which can be before the seed lands; load it again so Export sees them.
  await page.reload();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export saves" }).click();
  const file = info.outputPath("halflife.wasmrsave");
  await (await download).saveAs(file);
  await seed(page, DB, 2);

  const playing = await context.newPage();
  await playing.goto("/play?game=halflife");
  await expect(playing.locator(".step").nth(3)).toHaveClass(/active|done/, { timeout: slow(180_000) });

  await page.locator("#import-file").setInputFiles(file);
  await page.getByRole("button", { name: "Replace saves" }).click();
  await expect(page.locator("#saves-result")).toContainText("Close the tab where Half-Life: Uplink is running");
  await playing.close();
});
