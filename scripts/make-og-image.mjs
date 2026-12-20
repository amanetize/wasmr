#!/usr/bin/env node
// Render the link-preview card (web/public/og-image.jpg, 1200×630) from the site's own
// fonts and art. Needs the local site running: scripts/serve-site.sh (port 8080).
// Usage: node scripts/make-og-image.mjs   (Playwright comes from web/node_modules)
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(new URL("../web/package.json", import.meta.url))("@playwright/test");

const out = new URL("../web/public/og-image.jpg", import.meta.url).pathname;
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto("http://127.0.0.1:8080/about");
// The logo's shapes, read from web/public/logo.svg: the white part, then the green part.
const [INK, MARK] = [...readFileSync(new URL("../web/public/logo.svg", import.meta.url), "utf8").matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
await page.evaluate(() => {
  const box = (id, rot, x, y, z) =>
    `<img src="/img/boxart/${id}-480.webp" alt="" style="position:absolute;left:${x}px;top:${y}px;width:230px;border-radius:8px;transform:rotate(${rot}deg);box-shadow:0 24px 60px rgba(0,0,0,.65);z-index:${z}">`;
  document.body.innerHTML = `
    <div style="position:fixed;inset:0;background:#08090b;overflow:hidden;font-family:var(--font);text-align:left">
      <img src="/img/keyart/supertuxkart-1600.webp" alt="" style="position:absolute;right:-120px;top:0;height:630px;opacity:.55;object-fit:cover;width:900px;object-position:40% 30%">
      <div style="position:absolute;inset:0;background:linear-gradient(90deg,#08090b 38%,rgba(8,9,11,.55) 70%,rgba(8,9,11,.2))"></div>
      <div style="position:absolute;left:72px;top:64px;display:flex;align-items:center;gap:16px;color:#f4f5f7;font-weight:800;font-size:40px;letter-spacing:-.02em"><svg viewBox="0 0 443 216" style="height:23px"><path fill="#f4f5f7" d="${INK}"/><path fill="#a0f839" d="${MARK}"/></svg>wasmr</div>
      <div style="position:absolute;left:72px;top:178px;width:560px;color:#f4f5f7;font-weight:800;font-size:72px;line-height:1;letter-spacing:-.03em">Real PC games, in your browser.</div>
      <div style="position:absolute;left:72px;top:440px;width:520px;color:#c9ced8;font-size:28px;line-height:1.35">Pick a game, press Play. Nothing to install.</div>
      <div style="position:absolute;left:72px;bottom:56px;color:#a7adb8;font-size:24px;font-weight:600">wasmr.pages.dev</div>
      ${box("halflife", -7, 690, 150, 1)}${box("maxpayne", 2, 820, 120, 2)}${box("supertuxkart", 9, 950, 170, 3)}
    </div>`;
});
await page.waitForLoadState("networkidle");
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
await page.screenshot({ path: out, type: "jpeg", quality: 85 });
await browser.close();
console.log(`Wrote ${out}`);
