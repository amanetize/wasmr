import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const TITLES = readdirSync("../profiles")
  .filter((n) => n.endsWith(".json"))
  .map((n) => (JSON.parse(readFileSync(`../profiles/${n}`, "utf8")) as { title: string }).title);

test("an old game link lists the games there are, without a script error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/game?game=nfshp2");
  await expect(page.getByRole("heading", { name: "Game not found" })).toBeVisible();
  for (const title of TITLES) await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
  await expect(page.locator("#device-status")).toBeHidden();
  expect(errors).toEqual([]);
});

test("controller remapping works from the keyboard", async ({ page }) => {
  await page.goto("/game?game=halflife");
  const row = page.getByRole("row", { name: /A \/ Cross/ });
  await expect(row).toContainText("Space");

  // Escape cancels and leaves focus on the row's button.
  await page.getByRole("button", { name: "Change A / Cross" }).click();
  await expect(row).toContainText("Press a key");
  await expect(page.locator("#pad-status")).toContainText("Escape to cancel");
  await page.keyboard.press("Escape");
  await expect(row).not.toContainText("Press a key");
  await expect(row).toContainText("Space");
  await expect(page.getByRole("button", { name: "Change A / Cross" })).toBeFocused();

  // Tab moves focus instead of being bound; back on Cancel, the next key is bound.
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Cancel changing A / Cross" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Change B / Circle" })).toBeFocused();
  await expect(row).toContainText("Press a key");
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: "Cancel changing A / Cross" })).toBeFocused();
  await page.keyboard.press("KeyF");
  await expect(row).not.toContainText("Press a key");
  await expect(page.locator("#pad-status")).toContainText("now presses F");
  await expect(page.getByRole("button", { name: "Change A / Cross" })).toBeFocused();
});
