#!/usr/bin/env node
// Start one game in the staged site, in installed Chrome, and record how far it gets: the time
// to each loading step, screenshots of the game frame and the engine log. For trying a new game
// on a machine without a screen, such as a CI runner. The site must already be served.
//
// Usage: node tools/trial-game.mjs <game id> <out dir> [--base http://127.0.0.1:8090]
//        [--minutes 6] [--keys Space,Enter] [--annotate]
// --keys: keys pressed one at a time, 8 s apart, once the game is running, with a screenshot
//         after each. --annotate: also print the results as GitHub Actions notices, so they
//         can be read from the run's annotations.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const [id, out] = args;
if (!id || !out) {
  console.error("usage: trial-game.mjs <game id> <out dir> [--base URL] [--minutes N] [--keys K1,K2] [--annotate]");
  process.exit(2);
}
const base = opt("--base", "http://127.0.0.1:8090");
const minutes = Number(opt("--minutes", "6"));
const keys = (opt("--keys", "") || "").split(",").filter(Boolean);
const annotate = args.includes("--annotate");
mkdirSync(out, { recursive: true });

const escape = (s) => s.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");
const notice = (title, text) => {
  if (annotate) console.log(`::notice title=${escape(title)}::${escape(text)}`);
};

const browser = await chromium.launch({
  channel: "chrome",
  // No GPU on CI machines: draw WebGL in software, as the browser tests do.
  args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ viewport: { width: 1100, height: 860 } });
// A fixed processor score, as if the speed test had just run (playwright.config.ts does the same).
await context.addInitScript(() => {
  if (!localStorage.getItem("wasmr.cpuScore")) localStorage.setItem("wasmr.cpuScore", JSON.stringify({ score: 1, at: Date.now() }));
});
const page = await context.newPage();
const consoleLines = [];
page.on("console", (m) => consoleLines.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => consoleLines.push(`[pageerror] ${e.message}`));

const t0 = Date.now();
const since = () => ((Date.now() - t0) / 1000).toFixed(1);
const timeline = [];
const mark = (what) => {
  timeline.push(`${since()} s  ${what}`);
  console.log(`${since()} s  ${what}`);
};

let shot = 0;
const shots = [];
async function screenshot(label) {
  const name = `${String(++shot).padStart(2, "0")}-${label}.jpg`;
  const frame = page.locator("iframe.engine");
  const target = (await frame.count()) ? frame : page.locator("body");
  try {
    const buf = await target.screenshot({ type: "jpeg", quality: 40, scale: "css" });
    writeFileSync(join(out, name), buf);
    shots.push({ name, buf });
    mark(`screenshot ${name}`);
  } catch (e) {
    mark(`screenshot ${name} failed: ${e.message}`);
  }
}

async function engineLog() {
  const frame = page.frames().find((f) => f.url().includes("/engine/boxedwine"));
  if (!frame) return "";
  return frame.evaluate(() => document.getElementById("output")?.value ?? "").catch(() => "");
}

await page.goto(`${base}/play?game=${encodeURIComponent(id)}&debug`);
mark("opened the player");
let lastStep = "";
let running = false;
const deadline = t0 + minutes * 60_000;
let nextShot = Date.now() + 30_000;
while (Date.now() < deadline) {
  const step = await page.locator(".step.active span").first().textContent({ timeout: 1000 }).catch(() => "");
  if (step && step !== lastStep) {
    lastStep = step;
    mark(`step: ${step}`);
  }
  const failed = await page.locator("#message:not([hidden]) #message-title").textContent({ timeout: 500 }).catch(() => null);
  if (failed) {
    mark(`message: ${failed}`);
    break;
  }
  if (await page.locator("#stage[data-state=running]").count()) {
    running = true;
    mark("running (loader lifted)");
    break;
  }
  if (Date.now() >= nextShot) {
    await screenshot("loading");
    nextShot = Date.now() + 45_000;
  }
  await page.waitForTimeout(1000);
}

if (running) {
  await page.waitForTimeout(3000);
  await screenshot("running");
  await page.locator("iframe.engine").click();
  for (const key of keys) {
    await page.keyboard.press(key);
    mark(`pressed ${key}`);
    await page.waitForTimeout(8000);
    await screenshot(`after-${key}`);
  }
  await page.waitForTimeout(10000);
  await screenshot("end");
} else {
  await screenshot("stopped");
}

const log = await engineLog();
writeFileSync(join(out, "engine.log"), log);
writeFileSync(join(out, "console.log"), consoleLines.join("\n"));
writeFileSync(join(out, "timeline.txt"), timeline.join("\n"));
mark(`engine log: ${log.length} characters`);

notice(`${id}: timeline`, timeline.join("\n"));
// The end of the engine log, without the emulator's speed lines, in pieces that fit a notice.
const tail = log
  .split("\n")
  .filter((l) => l && !l.startsWith("[MIPS]"))
  .join("\n")
  .slice(-120_000);
for (let i = 0, part = 1; i < tail.length; i += 40_000, part++) notice(`${id}: engine log, part ${part}`, tail.slice(i, i + 40_000));
notice(`${id}: browser console`, consoleLines.slice(-80).join("\n").slice(-30_000));
for (const s of shots.slice(-4)) notice(`${id}: ${s.name} (base64 JPEG)`, s.buf.toString("base64"));

await browser.close();
process.exit(running ? 0 : 1);
