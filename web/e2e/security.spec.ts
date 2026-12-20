import { expect, test } from "@playwright/test";

// Plays a game to its first frame and the first click (which starts audio and
// mouse capture), checks that click lands in the game with nothing over it and that the engine may
// hide the cursor, and fails on any Content Security Policy violation in the page
// or the engine frame, or any request that fails (4xx/5xx). Also checks cross-origin
// isolation, which the engine needs. Runs for Half-Life (overlay mount) and SuperTuxKart (app
// mount, long arguments, smooth scaling), so both kinds of launch settings pass the engine guard.
const STARTS = [
  { id: "halflife", runningWithin: 150_000 },
  { id: "supertuxkart", runningWithin: 240_000 },
];
for (const { id, runningWithin } of STARTS)
  test(`${id} starts with no security policy violations`, async ({ page }) => {
    test.setTimeout(runningWithin + 60_000);
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/Content Security Policy|Content-Security-Policy/i.test(m.text()))
        violations.push(`${m.text().slice(0, 120)} (${m.location().url.split("?")[0]})`);
    });
    const failed: string[] = [];
    page.context().on("response", (r) => {
      if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
    });
    const res = await page.goto(`/play?game=${id}`);
    expect(res?.headers()["cross-origin-embedder-policy"]).toBe("require-corp");
    expect(await page.evaluate(() => self.crossOriginIsolated)).toBe(true);
    await expect(page.locator("#stage[data-state=running]")).toBeAttached({ timeout: runningWithin });
    await page.waitForTimeout(500); // the loader's fade-out
    // Nothing sits over the game: the point we click is the game frame itself, and the click reaches the game.
    const box = (await page.locator("iframe.engine").boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [x, y])).toBe("engine");
    const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"))!;
    await frame.evaluate(() => {
      const w = window as unknown as { __clicks: number };
      w.__clicks = 0;
      // The engine stops mouse events on its window; pointer events go past it.
      window.addEventListener("pointerdown", () => w.__clicks++, true);
    });
    await page.mouse.click(x, y);
    expect(await frame.evaluate(() => (window as unknown as { __clicks: number }).__clicks)).toBeGreaterThan(0);
    // The engine was started allowed to hide the cursor (games that hide theirs don't show the Mac
    // cursor on top), and its own capture-on-every-click box is off again afterwards.
    const engineState = await frame.evaluate(() => ({
      args: (window as unknown as { Module: { arguments: string[] } }).Module.arguments,
      lockBox: (document.getElementById("pointerLock") as HTMLInputElement).checked,
    }));
    expect(engineState.args).not.toContain("-disableHideCursor");
    expect(engineState.lockBox).toBe(false);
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

// ZAP's CSP alerts are muted (.github/zap-rules.tsv), so the exact policies are pinned here.
test("pages and the engine send the expected security headers", async ({ request }) => {
  const site = (await request.get("/")).headers();
  expect(site["content-security-policy"]).toContain("script-src 'self';");
  expect(site["content-security-policy"]).not.toContain("unsafe-eval");
  expect(site["content-security-policy"]).toContain("frame-ancestors 'self'");
  expect(site["strict-transport-security"]).toContain("max-age=");
  expect(site["cross-origin-embedder-policy"]).toBe("require-corp");
  expect(site["access-control-allow-origin"]).toBeUndefined();
  const engine = (await request.get("/engine/boxedwine.js")).headers();
  expect(engine["content-security-policy"]).toContain("'wasm-unsafe-eval'");
  expect(engine["content-security-policy"]).not.toMatch(/'unsafe-eval'|script-src[^;]*'unsafe-inline'/);
});

test("with error reports off, nothing is sent to Sentry", async ({ page }) => {
  const sentry: string[] = [];
  page.on("request", (r) => {
    if (/sentry/i.test(r.url())) sentry.push(r.url());
  });
  await page.goto("/");
  await page.goto("/play?game=nope");
  await page.waitForTimeout(2500);
  expect(sentry).toEqual([]);
});
