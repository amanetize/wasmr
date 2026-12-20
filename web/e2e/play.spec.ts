import { expect, test } from "@playwright/test";

test("mute holds when the game starts its sound after the button was pressed", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/play?game=halflife");
  await page.getByRole("button", { name: "Mute" }).click();
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: 150_000 });
  await page.locator("iframe.engine").click();
  await page.keyboard.press("KeyA");
  await page.waitForTimeout(500);
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"))!;
  const state = await frame.evaluate(
    () => (window as unknown as { Module: { boxedwineAudio?: { context?: AudioContext } } }).Module.boxedwineAudio?.context?.state,
  );
  expect(state).toBe("suspended");
});

test("an engine failure during play shows a message", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/play?game=halflife");
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: 150_000 });
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"))!;
  await frame.evaluate(() => {
    const out = document.getElementById("output") as HTMLTextAreaElement;
    out.value += "\nAborted(test)\n";
  });
  await expect(page.getByRole("dialog", { name: "The game stopped" })).toBeVisible({ timeout: 10_000 });
});
