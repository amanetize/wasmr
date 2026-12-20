import { expect, type Page, test } from "@playwright/test";
import runtime from "../src/runtime.json" with { type: "json" };

const RUNTIME_PIECES = `/packages/${runtime.sha256.slice(0, 16)}/`;

function piecesKept(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const name = (await caches.keys()).find((k) => k.endsWith("-pieces"));
    return name ? (await (await caches.open(name)).keys()).length : 0;
  });
}

test("an interrupted download keeps finished pieces and resumes", async ({ page }) => {
  test.setTimeout(180_000);
  // Break the connection at the runtime's 7th piece.
  await page.route(`**${RUNTIME_PIECES}06.bin`, (r) => r.abort("connectionreset"));
  await page.goto("/play?game=halflife");
  await expect(page.getByText("Download interrupted")).toBeVisible({ timeout: 60_000 });
  expect(await piecesKept(page)).toBeGreaterThanOrEqual(3);

  await page.unroute(`**${RUNTIME_PIECES}06.bin`);
  const refetched: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes(`${RUNTIME_PIECES}00.bin`)) refetched.push(r.url());
  });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".step").nth(2)).toHaveClass(/done/, { timeout: 120_000 });
  expect(refetched).toEqual([]); // the first piece was kept, not downloaded again
  expect(await piecesKept(page)).toBe(0); // pieces are removed once joined

  // A warm start downloads nothing.
  const downloads: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/packages/")) downloads.push(r.url());
  });
  await page.goto("/play?game=halflife");
  await expect(page.locator(".step").nth(3)).toHaveClass(/active|done/, { timeout: 30_000 });
  expect(downloads).toEqual([]);
});

test("pages show an offline notice when the network is gone", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the service worker
  await context.setOffline(true);
  await page.goto("/storage");
  await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});

test("Restart waits until there is a game to restart", async ({ page }) => {
  // Hold every download so the page stays on the download steps.
  await page.route("**/packages/**", () => {});
  await page.goto("/play?game=halflife");
  await expect(page.locator(".step").nth(1)).toHaveClass(/active/, { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Restart game" })).toBeDisabled();
  await expect(page.locator("iframe.engine")).toHaveCount(0);
});
