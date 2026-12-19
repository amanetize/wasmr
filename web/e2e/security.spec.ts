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
