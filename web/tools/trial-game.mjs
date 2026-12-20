#!/usr/bin/env node
// Start one game in the staged site, in installed Chrome, and record how far it gets: the time
// to each loading step, screenshots of the game frame and the engine log. For trying a new game
// on a machine without a screen, such as a CI runner. The site must already be served.
//
// Usage: node tools/trial-game.mjs <game id> <out dir> [--base http://127.0.0.1:8090]
//        [--minutes 6] [--settle 60] [--keys Space,Enter] [--annotate]
// --settle: seconds to watch the running game, with a screenshot each minute, before any key.
// --keys: keys pressed one at a time, 8 s apart, once the game is running, with a screenshot
//         after each. --annotate: also print the results as GitHub Actions notices, so they
//         can be read from the run's annotations. A notice holds about 4 KB, so each
//         screenshot is also described in text: its brightness and a coarse character map.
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
const settle = Number(opt("--settle", "60"));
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

/** Describe a screenshot in text: mean brightness, share of non-black pixels and a 64x24 map. */
// A blank page of its own, outside the site's Content Security Policy, which blocks data: fetches.
const scratch = await context.newPage();
async function describe(buf) {
  return scratch.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob());
    const W = 64, H = 24;
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    const ramp = " .:-=+*#%@";
    let sum = 0, lit = 0, map = "";
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
        sum += v;
        if (v > 0.05) lit++;
        map += ramp[Math.min(9, Math.floor(v * 10))];
      }
      map += "\n";
    }
    return `${img.width}x${img.height}, brightness ${(sum / (W * H)).toFixed(3)}, lit ${((100 * lit) / (W * H)).toFixed(0)}%\n${map}`;
  }, buf.toString("base64"));
}

async function screenshot(label) {
  const name = `${String(++shot).padStart(2, "0")}-${label}.jpg`;
  const frame = page.locator("iframe.engine");
  const target = (await frame.count()) ? frame : page.locator("body");
  try {
    const buf = await target.screenshot({ type: "jpeg", quality: 40, scale: "css" });
    writeFileSync(join(out, name), buf);
    const text = await describe(buf).catch((e) => `not described: ${e.message}`);
    writeFileSync(join(out, `${name}.txt`), text);
    shots.push({ name, text });
    mark(`screenshot ${name}: ${text.split("\n")[0]}`);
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
  for (let left = settle; left > 0; left -= 60) {
    await page.waitForTimeout(Math.min(60, left) * 1000);
    await screenshot("running");
    mark(`emulator speed: ${(await engineLog()).match(/\[MIPS\][^\n]*/g)?.at(-1) ?? "not reported"}`);
  }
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

/** Files the game wrote (the engine keeps them in IndexedDB): every path, and the text of log files. */
async function writtenFiles() {
  return page.evaluate(async () => {
    const out = { paths: [], logs: [] };
    for (const { name } of await indexedDB.databases()) {
      if (!name) continue;
      const db = await new Promise((ok, no) => {
        const r = indexedDB.open(name);
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
      if (!db.objectStoreNames.contains("FILE_DATA")) {
        db.close();
        continue;
      }
      const store = db.transaction("FILE_DATA", "readonly").objectStore("FILE_DATA");
      const [keys, values] = await Promise.all(
        [store.getAllKeys(), store.getAll()].map((r) => new Promise((ok) => (r.onsuccess = () => ok(r.result)))),
      );
      keys.forEach((k, i) => {
        out.paths.push(`${name} ${k}`);
        const v = values[i];
        if (/\.log$|\.txt$|stderr|stdout/i.test(String(k)) && v?.contents) {
          out.logs.push(`--- ${k}\n${new TextDecoder().decode(v.contents).slice(-6000)}`);
        }
      });
      db.close();
    }
    return out;
  });
}

const log = await engineLog();
await page.waitForTimeout(5000);
const files = await writtenFiles().catch((e) => ({ paths: [`not read: ${e.message}`], logs: [] }));
writeFileSync(join(out, "files.txt"), `${files.paths.join("\n")}\n\n${files.logs.join("\n\n")}`);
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
  .slice(-11_400);
for (let i = 0, part = 1; i < tail.length; i += 3_800, part++) notice(`${id}: engine log, part ${part}`, tail.slice(i, i + 3_800));
// Repeated lines (WebGL warnings) once each, with a count.
const counts = new Map();
for (const l of consoleLines) counts.set(l, (counts.get(l) ?? 0) + 1);
const noise = /\[WASM JIT batching\]|\[wasmr \+|^\[log\] (setting|Use |File created|Emulator params|\[WASM JIT\] imported)/;
notice(
  `${id}: browser console`,
  [...counts]
    .filter(([l]) => !noise.test(l))
    .map(([l, n]) => (n > 1 ? `${n}x ${l}` : l))
    .join("\n")
    .slice(-3800),
);
for (const s of shots.slice(-2)) notice(`${id}: ${s.name}`, s.text);
notice(`${id}: files the game wrote`, files.paths.filter((p) => !/\/(windows|users\/[^/]+\/(AppData|Temp))\//i.test(p)).join("\n").slice(-3800));
notice(`${id}: the game's own logs`, files.logs.join("\n\n").slice(-3800));

await browser.close();
process.exit(running ? 0 : 1);
