// Device check: what the browser reports, plus a short CPU speed test.
// Browsers round or hide many values, so results are guidance, not a guarantee.

import type { GameProfile } from "./catalog";

export type Mark = "pass" | "warn" | "fail" | "info";

export interface DeviceInfo {
  browser: string;
  browserOk: boolean;
  mobile: boolean;
  cores: number | null;
  memoryGB: number | null;
  gpu: string | null;
  webgl2: boolean;
  isolated: boolean;
  storageFreeBytes: number | null;
  cpuScore: number | null;
}

export interface CheckRow {
  label: string;
  value: string;
  mark: Mark;
  hint?: string;
}

export type Verdict = "ready" | "slow" | "unsupported";

function detectBrowser(): { name: string; ok: boolean; mobile: boolean } {
  const ua = navigator.userAgent;
  const uad = (navigator as Navigator & { userAgentData?: { brands: { brand: string; version: string }[]; mobile: boolean } })
    .userAgentData;
  const mobile = uad?.mobile ?? /Mobi|Android|iPhone|iPad/i.test(ua);
  const brand =
    uad?.brands.find((b) => /Brave|Edge|Chrome|Chromium|Opera/.test(b.brand) && b.brand !== "Chromium") ??
    uad?.brands.find((b) => b.brand === "Chromium");
  if (brand) {
    const v = parseInt(brand.version, 10);
    return { name: `${brand.brand} ${v}`, ok: v >= 137, mobile };
  }
  const chrome = ua.match(/Chrome\/(\d+)/);
  if (chrome) return { name: `Chrome ${chrome[1]}`, ok: +chrome[1] >= 137, mobile };
  const ff = ua.match(/Firefox\/(\d+)/);
  if (ff) return { name: `Firefox ${ff[1]}`, ok: false, mobile };
  const safari = ua.match(/Version\/([\d.]+).*Safari/);
  if (safari) return { name: `Safari ${safari[1]}`, ok: false, mobile };
  return { name: "Unknown browser", ok: false, mobile };
}

function detectGpu(): { webgl2: boolean; gpu: string | null } {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return { webgl2: false, gpu: null };
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const raw = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : null;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    // "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro, Unspecified Version)" -> "Apple M4 Pro"
    const gpu = raw?.match(/Renderer:\s*([^,]+)/)?.[1] ?? raw?.replace(/^ANGLE \(|\)$/g, "") ?? null;
    return { webgl2: true, gpu };
  } catch {
    return { webgl2: false, gpu: null };
  }
}

// Score 1.0 is calibrated to an Apple M4 Pro in Chrome (see records/).
const BENCH_REFERENCE_OPS_PER_MS = 420000;
const SCORE_KEY = "wasmr.cpuScore";
const SCORE_TTL_MS = 24 * 3600_000;

/** Run the speed test in a Web Worker (off the main thread). Kept for a day. */
async function cpuScore(): Promise<number | null> {
  try {
    const saved = JSON.parse(localStorage.getItem(SCORE_KEY) ?? "null") as { score: number; at: number } | null;
    if (saved && Date.now() - saved.at < SCORE_TTL_MS) return saved.score;
  } catch {
    /* ignore a damaged entry */
  }
  try {
    const worker = new Worker(new URL("./bench.worker.ts", import.meta.url), { type: "module" });
    const opsPerMs = await new Promise<number>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<{ opsPerMs: number }>) => resolve(e.data.opsPerMs);
      worker.onerror = () => reject(new Error("speed test failed"));
      setTimeout(() => reject(new Error("speed test timed out")), 5000);
    }).finally(() => worker.terminate());
    const score = opsPerMs / BENCH_REFERENCE_OPS_PER_MS;
    localStorage.setItem(SCORE_KEY, JSON.stringify({ score, at: Date.now() }));
    return score;
  } catch {
    return null; // shown as "Unknown"; never blocks play
  }
}

export async function checkDevice(): Promise<DeviceInfo> {
  // Wait until the browser is idle: creating a WebGL context to read the GPU name can be slow
  // on software-rendered setups, and none of this is needed for the first paint.
  await new Promise<void>((r) => ("requestIdleCallback" in self ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 200)));
  const b = detectBrowser();
  const g = detectGpu();
  let storageFreeBytes: number | null = null;
  try {
    const est = await navigator.storage?.estimate();
    if (est?.quota != null) storageFreeBytes = est.quota - (est.usage ?? 0);
  } catch {
    /* not available */
  }
  const info: DeviceInfo = {
    browser: b.name,
    browserOk: b.ok,
    mobile: b.mobile,
    cores: navigator.hardwareConcurrency ?? null,
    memoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
    gpu: g.gpu,
    webgl2: g.webgl2,
    isolated: self.crossOriginIsolated === true,
    storageFreeBytes,
    cpuScore: await cpuScore(),
  };
  return info;
}

export function rowsFor(info: DeviceInfo, game: GameProfile | null, downloadBytes: number): CheckRow[] {
  const req = game?.requirements;
  const rows: CheckRow[] = [];
  rows.push({
    label: "Browser",
    value: info.browser,
    mark: info.browserOk ? "pass" : "fail",
    hint: info.browserOk ? undefined : "Use desktop Chrome, Edge or Brave (version 137 or newer).",
  });
  if (info.mobile) {
    rows.push({ label: "Device", value: "Phone or tablet", mark: "fail", hint: "These games need a desktop browser on a computer." });
  }
  const speed = info.cpuScore;
  let speedMark: Mark = "info";
  if (speed != null && req) speedMark = speed >= req.cpuScore ? "pass" : speed >= req.cpuScore * 0.6 ? "warn" : "fail";
  rows.push({
    label: "Processor speed",
    // Score 100 = the reference Mac (see BENCH_REFERENCE_OPS_PER_MS); faster machines score higher.
    value:
      speed == null
        ? "Unknown"
        : `Score ${Math.round(speed * 100)} (an Apple M4 Pro scores 100)${info.cores ? `, ${info.cores} threads` : ""}`,
    mark: speedMark,
    hint:
      speedMark === "warn"
        ? "May run slowly. Close other tabs for a smoother game."
        : speedMark === "fail"
          ? "Too slow for this game."
          : undefined,
  });
  const mem = info.memoryGB;
  rows.push({
    label: "Memory",
    value: mem == null ? "Not reported" : mem >= 8 ? "8 GB or more" : `About ${mem} GB`,
    mark: mem == null ? "info" : req && mem < req.memoryGB ? "warn" : "pass",
  });
  rows.push({
    label: "Graphics",
    value: info.gpu ?? (info.webgl2 ? "WebGL 2" : "No WebGL 2"),
    mark: info.webgl2 ? "pass" : "fail",
    hint: info.webgl2 ? undefined : "Turn on hardware acceleration in your browser settings.",
  });
  rows.push({
    label: "Storage",
    value: info.storageFreeBytes == null ? "Not reported" : `${fmtGB(info.storageFreeBytes)} available`,
    mark: info.storageFreeBytes == null ? "info" : info.storageFreeBytes > downloadBytes * 1.2 ? "pass" : "fail",
    hint:
      info.storageFreeBytes != null && info.storageFreeBytes <= downloadBytes * 1.2
        ? "Not enough browser storage for this game."
        : undefined,
  });
  return rows;
}

function fmtGB(bytes: number): string {
  return bytes >= 1e9 ? `${Math.round(bytes / 1e9)} GB` : `${Math.round(bytes / 1e6)} MB`;
}

export function verdict(rows: CheckRow[]): Verdict {
  if (rows.some((r) => r.mark === "fail")) return "unsupported";
  if (rows.some((r) => r.mark === "warn")) return "slow";
  return "ready";
}

// ------------------------------------------------- in-app and private browsers

const IN_APP_MARKERS: [RegExp, string][] = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, "Facebook"],
  [/musical_ly|TikTok|Bytedance/i, "TikTok"],
  [/\bLine\//i, "LINE"],
  [/Snapchat/i, "Snapchat"],
  [/Twitter/i, "X (Twitter)"],
  [/LinkedInApp/i, "LinkedIn"],
  [/; wv\)|\bWebView\b/i, "an in-app browser"],
];

/** Name of the app whose built-in browser this is, or null in a normal browser. */
export function inAppBrowser(ua = navigator.userAgent): string | null {
  for (const [re, name] of IN_APP_MARKERS) if (re.test(ua)) return name;
  return null;
}

/**
 * Best-effort guess at a private or incognito window: browsers hide this on
 * purpose, so it relies on offline storage being blocked or the storage quota
 * being unusually small (under 1 GB).
 */
export async function likelyPrivateWindow(storageAvailable: boolean): Promise<boolean> {
  if (!storageAvailable) return true;
  try {
    const est = await navigator.storage?.estimate();
    return est?.quota != null && est.quota < 1e9;
  } catch {
    return false;
  }
}

/** Hint text for in-app browsers and private windows, or null when none is needed. */
export async function limitedBrowserHint(storageAvailable: boolean): Promise<string | null> {
  const app = inAppBrowser();
  const where = app
    ? `You're in ${app === "an in-app browser" ? app : `${app}'s built-in browser`}.`
    : (await likelyPrivateWindow(storageAvailable))
      ? "This looks like a private window."
      : null;
  if (!where) return null;
  return `${where} Open this page in Chrome, Brave or Edge for the best experience. Here, stored games and saves may not last.`;
}

export const VERDICT_TEXT: Record<Verdict, string> = {
  ready: "Ready to play",
  slow: "May run slowly",
  unsupported: "Not supported on this device",
};
