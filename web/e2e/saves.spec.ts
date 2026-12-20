import { expect, type Page, test } from "@playwright/test";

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
      // The page's storage check can briefly recreate a wiped database with no store in it.
      if (!db.objectStoreNames.contains("FILE_DATA")) return 0;
      return await new Promise<number>((r) => {
        const q = db.transaction("FILE_DATA").objectStore("FILE_DATA").count();
        q.onsuccess = () => r(q.result);
      });
    } finally {
      db.close();
    }
  }, name);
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
  test.setTimeout(240_000);
  // Play once so the engine writes its files.
  await page.goto("/play?game=halflife");
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: 180_000 });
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
  await Promise.all([page.waitForEvent("load"), page.getByRole("button", { name: "Replace saves" }).click()]);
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
