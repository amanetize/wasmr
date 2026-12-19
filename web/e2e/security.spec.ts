import { expect, test } from "@playwright/test";

// Plays a game to its first frame and the first click (which starts audio and
// mouse capture), and fails on any Content Security Policy violation in the page
// or the engine frame, or any request that fails (4xx/5xx). Also checks cross-origin
// isolation, which the engine needs.
test("a game starts with no security policy violations", async ({ page }) => {
  test.setTimeout(180_000);
  const violations: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Content-Security-Policy/i.test(m.text()))
      violations.push(`${m.text().slice(0, 120)} (${m.location().url.split("?")[0]})`);
  });
  const failed: string[] = [];
  page.context().on("response", (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  const res = await page.goto("/play?game=halflife");
  expect(res?.headers()["cross-origin-embedder-policy"]).toBe("require-corp");
  expect(await page.evaluate(() => self.crossOriginIsolated)).toBe(true);
  await expect(page.locator("#capture-veil")).toBeVisible({ timeout: 150_000 });
  await page.mouse.click(720, 450);
  await page.waitForTimeout(4000);
  for (const v of violations) console.log("CSP:", v);
  expect(violations).toEqual([]);
  expect(failed).toEqual([]);
});

// The engine page must not take its setup from a crafted link (records/security-audit-001.md, C1/C2).
const INJECT = "overlayBase=http%3A%2F%2F%5B%3Cb%20id%3Dinjected%3Ex%3C%2Fb%3E";

test("opening the engine page directly sends you to the library", async ({ page }) => {
  await page.goto(`/engine/boxedwine?overlay=x.zip&p=a.exe&${INJECT}`);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("#injected")).toHaveCount(0);
});

test("inside the player, settings the player doesn't send are dropped", async ({ page }) => {
  await page.goto("/play?game=halflife");
  const frameEl = page.locator("iframe.engine");
  await expect(frameEl).toHaveCount(1);
  const crafted = `/engine/boxedwine?overlay=web-halflife-v56-r3.zip&p=c%3A%2Fweb-halflife.bat&${INJECT}&app-payload=UEsFBgAAAAAAAAAAAAAAAAAAAAAAAA%3D%3D&extract=1`;
  await frameEl.evaluate((f: HTMLIFrameElement, src) => {
    f.src = src;
  }, crafted);
  await page.waitForTimeout(1500);
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"));
  expect(frame).toBeTruthy();
  const url = new URL(frame?.url() ?? "");
  for (const key of ["overlayBase", "app-payload", "extract"]) expect(url.searchParams.has(key)).toBe(false);
  expect(url.searchParams.get("overlay")).toBe("web-halflife-v56-r3.zip");
  await expect(frame?.locator("#injected") ?? page.locator("#none")).toHaveCount(0);
});

test("inside the player, a malformed setting stops the engine page", async ({ page }) => {
  await page.goto("/play?game=halflife");
  const frameEl = page.locator("iframe.engine");
  await frameEl.evaluate((f: HTMLIFrameElement) => {
    f.src = "/engine/boxedwine?overlay=%3Cb%3Ex.zip&p=a.exe";
  });
  await page.waitForTimeout(1500);
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"));
  expect(await frame?.evaluate(() => document.querySelectorAll("script, canvas, b").length)).toBe(0);
});
