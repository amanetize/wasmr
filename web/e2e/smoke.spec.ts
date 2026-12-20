import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const PROFILES = readdirSync("../profiles")
  .filter((n) => n.endsWith(".json"))
  .map((n) => JSON.parse(readFileSync(`../profiles/${n}`, "utf8")) as { title: string; featured?: boolean });
const GAME_COUNT = PROFILES.length;

test("library shows a selected game and its tiles", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/wasmr/);
  await expect(page.locator("h1.title")).not.toBeEmpty();
  await expect(page.getByRole("option")).toHaveCount(GAME_COUNT);
  await expect(page.getByRole("option", { selected: true })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Play / })).toBeVisible();
});

test("featured games come first, under their own label", async ({ page }) => {
  const featured = PROFILES.filter((p) => p.featured);
  test.skip(featured.length === 0 || featured.length === GAME_COUNT, "no separate featured group");
  await page.goto("/");
  await expect(page.locator(".rail-group").first()).toHaveText("Featured");
  await expect(page.locator(".rail-group")).toHaveCount(2);
  const names = await page.getByRole("option").locator(".name").allTextContents();
  expect(names.slice(0, featured.length).sort()).toEqual(featured.map((p) => p.title).sort());
});

test("arrow keys move the selection and update the hero", async ({ page }) => {
  await page.goto("/");
  const tiles = page.getByRole("listbox");
  await tiles.focus();
  const before = await page.locator("h1.title").textContent();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("h1.title")).not.toHaveText(before ?? "");
  const selected = await page.getByRole("option", { selected: true }).locator(".name").textContent();
  await expect(page.locator("h1.title")).toHaveText(selected ?? "");
});

test("Installed filter shows an empty state on a fresh browser", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Installed" }).click();
  await expect(page.getByText("No games installed yet")).toBeVisible();
  await page.getByRole("button", { name: "Library" }).click();
  await expect(page.getByRole("option")).toHaveCount(GAME_COUNT);
});

test("game page shows storage, history, files, requirements and credits", async ({ page }) => {
  await page.goto("/game?game=maxpayne");
  await expect(page.locator("h1.title")).toHaveText("Max Payne");
  for (const name of ["On this computer", "Play history", "Files and updates", "Requirements", "Controls", "Credits"]) {
    await expect(page.getByRole("heading", { name })).toBeVisible();
  }
  await expect(page.locator("#storage-facts")).toContainText("Game files");
});

test("unknown game page says so", async ({ page }) => {
  await page.goto("/game?game=nope");
  await expect(page.getByRole("heading", { name: "Game not found" })).toBeVisible();
});

test("storage page shows the empty state on a fresh browser", async ({ page }) => {
  await page.goto("/storage");
  await expect(page.getByRole("heading", { name: "Storage" })).toBeVisible();
  await expect(page.getByText("Nothing stored yet")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove from selected games" })).toBeDisabled();
});

test("play page downloads the game and starts Windows", async ({ page }) => {
  await page.goto("/play?game=halflife");
  await expect(page.locator("#loader-title")).toHaveText("Half-Life: Uplink");
  await expect(page.locator(".step").nth(2)).toHaveClass(/done/, { timeout: 60_000 });
  await expect(page.locator(".step").nth(3)).toHaveClass(/active|done/);
  await expect(page.locator("iframe.engine")).toHaveCount(1);
});

test("missing pages get the 404 page", async ({ page }) => {
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
});

test("old .html addresses redirect to the clean ones, keeping the query", async ({ page }) => {
  await page.goto("/play.html?game=halflife");
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe("/play?game=halflife");
});

test("about page lists every game's credits, and the sitemap lists every game", async ({ page, request }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { name: "Licences" })).toBeVisible();
  await expect(page.locator("#game-credits li")).toHaveCount(GAME_COUNT);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const id of ["halflife", "maxpayne", "nfshp2"]) expect(sitemap).toContain(`/game?game=${id}`);
});

test("games are listed richest first, and a coming-soon game can't be played", async ({ page }) => {
  await page.goto("/");
  const names = await page.getByRole("option").locator(".name").allTextContents();
  expect(names[0]).toBe("Half-Life: Uplink");
  expect(names.at(-2)).toBe("SkiFree");
  expect(names.at(-1)).toBe("Need for Speed: Hot Pursuit 2");
  await page.goto("/play?game=nfshp2");
  await expect(page.getByRole("heading", { name: "Need for Speed: Hot Pursuit 2 is coming soon" })).toBeVisible();
  expect(await page.locator("iframe.engine").count()).toBe(0);
});
