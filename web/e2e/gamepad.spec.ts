import { expect, type Page, test } from "@playwright/test";
import { slow } from "./slow";

// A scriptable stand-in for a standard controller: tests set window.__pad.
async function fakePad(page: Page) {
  await page.addInitScript(() => {
    const pad = {
      id: "Test controller (STANDARD GAMEPAD)",
      index: 0,
      connected: true,
      mapping: "standard",
      timestamp: 0,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad, null, null, null] });
  });
}

const press = (page: Page, i: number, down: boolean) =>
  page.evaluate(
    ([i, down]) => {
      const pad = (window as unknown as { __pad: { buttons: { pressed: boolean; value: number }[] } }).__pad;
      pad.buttons[i as number] = { ...pad.buttons[i as number], pressed: down as boolean, value: down ? 1 : 0 };
    },
    [i, down],
  );

/** The engine frame, with a recorder of what the controller sends into the game. */
async function recordInput(page: Page) {
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"))!;
  await frame.evaluate(() => {
    const w = window as unknown as { __sent: string[]; Module: Record<string, unknown> };
    w.__sent = [];
    const canvas = document.getElementById("canvas")!;
    const dispatch = canvas.dispatchEvent.bind(canvas);
    canvas.dispatchEvent = (e: Event) => {
      w.__sent.push(`${e.type}:${(e as KeyboardEvent).code ?? (e as MouseEvent).button}`);
      return dispatch(e);
    };
    const move = w.Module._boxedwineEmscriptenMouseMove as (dx: number, dy: number, r: number) => void;
    w.Module._boxedwineEmscriptenMouseMove = (dx: number, dy: number, r: number) => {
      w.__sent.push("look");
      move(dx, dy, r);
    };
  });
  return frame;
}

test("controller buttons and sticks reach the game", async ({ page }) => {
  test.setTimeout(slow(180_000));
  await fakePad(page);
  await page.goto("/play?game=halflife");
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: slow(150_000) });
  const frame = await recordInput(page);
  await press(page, 0, true); // A -> Space (jump)
  await page.waitForTimeout(150);
  await press(page, 0, false);
  await page.evaluate(() => {
    (window as unknown as { __pad: { axes: number[] } }).__pad.axes = [0, -1, 1, 0]; // forward + look right
  });
  await page.waitForTimeout(300);
  const sent = await frame.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
  expect(sent).toContain("keydown:Space");
  expect(sent).toContain("keyup:Space");
  expect(sent).toContain("keydown:KeyW");
  expect(sent).toContain("look");
});

test("the controller still reaches the game after Restart", async ({ page }) => {
  test.setTimeout(slow(300_000));
  await fakePad(page);
  await page.goto("/play?game=halflife");
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: slow(150_000) });
  await press(page, 0, true);
  await page.waitForTimeout(100);
  await press(page, 0, false);
  await page.getByRole("button", { name: "Restart game" }).click();
  await expect(page.locator("#stage[data-state=running]")).not.toBeAttached();
  await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: slow(150_000) });
  const frame = await recordInput(page);
  await press(page, 0, true);
  await page.waitForTimeout(150);
  await press(page, 0, false);
  await page.waitForTimeout(100);
  const sent = await frame.evaluate(() => (window as unknown as { __sent: string[] }).__sent);
  expect(sent).toContain("keydown:Space");
});

test("controller buttons can be remapped on the game page and reset", async ({ page }) => {
  await fakePad(page);
  await page.goto("/game?game=halflife");
  await expect(page.getByRole("heading", { name: "Controller buttons" })).toBeVisible();
  await expect(page.locator("#pad-status")).toContainText("Connected: Test controller");
  const row = page.getByRole("row", { name: /A \/ Cross/ });
  await expect(row).toContainText("Space");
  await page.getByRole("button", { name: "Change A / Cross" }).click();
  await expect(row).toContainText("Press a key");
  await page.keyboard.press("KeyF");
  await expect(row).toContainText("F");
  await page.reload();
  await expect(page.getByRole("row", { name: /A \/ Cross/ })).toContainText("F");
  await page.getByRole("button", { name: "Reset to this game's defaults" }).click();
  await expect(page.getByRole("row", { name: /A \/ Cross/ })).toContainText("Space");
});
