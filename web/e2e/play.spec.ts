import { expect, test } from "@playwright/test";

test("mute holds when the game starts its sound after the button was pressed", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/play?game=halflife");
  await page.getByRole("button", { name: "Mute" }).click();
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: 150_000 });
  await page.locator("iframe.engine").click();
  await page.keyboard.press("KeyA");
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"))!;
  const audioState = () =>
    frame.evaluate(
      () => (window as unknown as { Module: { boxedwineAudio?: { context?: AudioContext } } }).Module.boxedwineAudio?.context?.state,
    );
  // The engine creates its audio only when the game opens it, which a browser without an audio device may never do.
  let state: AudioContextState | undefined;
  for (let i = 0; i < 40 && !state; i++) {
    await page.waitForTimeout(500);
    state = await audioState();
  }
  test.skip(!state, "the game opened no audio in this browser");
  await page.keyboard.press("KeyA");
  await page.waitForTimeout(500);
  state = await audioState();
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

test("a game played without the mouse hides the pointer while it rests", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/play?game=supertuxkart");
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: 200_000 });
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"))!;
  const hidden = () => frame.evaluate(() => document.documentElement.classList.contains("wasmr-idle-pointer"));
  await expect.poll(hidden, { timeout: 5000 }).toBe(true);
  const box = (await page.locator("iframe.engine").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2);
  expect(await hidden()).toBe(false);
});

test("download progress is a progress bar, and steps are announced once each", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    const w = window as unknown as { __announced: string[] };
    w.__announced = [];
    document.addEventListener("DOMContentLoaded", () => {
      const status = document.getElementById("loader-status")!;
      new MutationObserver(() => w.__announced.push(status.textContent ?? "")).observe(status, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
  });
  await page.goto("/play?game=halflife");
  await expect(page.getByRole("progressbar", { name: "Download progress" })).toHaveAttribute("aria-valuenow", /\d+/, {
    timeout: 60_000,
  });
  await expect(page.locator(".step").nth(3)).toHaveClass(/active|done/, { timeout: 150_000 });
  const announced = await page.evaluate(() => (window as unknown as { __announced: string[] }).__announced);
  expect(announced.length).toBeLessThanOrEqual(5);
  expect(announced).toContain("Download the game…");
});
