// What the loader shows while Windows and the game start, read from the engine log.

export type BootStage = "engine" | "windows" | "window" | "graphics" | "finishing";

/** Log lines that mark each stage, checked from the last stage back. */
const MARKERS: [BootStage, RegExp][] = [
  ["graphics", /wined3d_dll_init/],
  ["window", /Showing Window/],
  ["windows", /first JIT block executed/],
];

/** The least share of the bar each stage shows, so the bar never goes back when a stage starts early. */
const FLOOR: Record<BootStage, number> = { engine: 0, windows: 0.05, window: 0.45, graphics: 0.6, finishing: 0.9 };

export function stageText(stage: BootStage, title: string): string {
  switch (stage) {
    case "engine":
      return "Loading the PC emulator";
    case "windows":
      return "Starting Windows";
    case "window":
      return `Opening ${title}`;
    case "graphics":
      return "Starting 3D graphics";
    case "finishing":
      return `${title} is almost ready`;
  }
}

/** The stage the log has reached. `log` is null before the engine page has a log; `ready` is true once the game's own ready line appeared. */
export function bootStage(log: string | null, ready: boolean): BootStage {
  if (ready) return "finishing";
  if (log == null) return "engine";
  for (const [stage, marker] of MARKERS) if (marker.test(log)) return stage;
  return "engine";
}

/**
 * How far the start is, from how long the last start on this computer took.
 * `leftMs` is null when there is no earlier start, or this one is already taking longer.
 */
export function bootEstimate(stage: BootStage, elapsedMs: number, expectedMs: number | null): { fraction: number; leftMs: number | null } {
  const floor = FLOOR[stage];
  if (!expectedMs) return { fraction: floor, leftMs: null };
  const byTime = Math.min(elapsedMs / expectedMs, 0.97);
  const left = expectedMs - elapsedMs;
  return { fraction: Math.max(floor, byTime), leftMs: left > 1000 ? left : null };
}

const KEY = "wasmr:start-ms:";

/** How long the last start of this game took on this computer, in ms, or null. */
export function lastStartMs(id: string, store: Pick<Storage, "getItem"> = localStorage): number | null {
  try {
    const n = Number(store.getItem(KEY + id));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/** Remember how long this start took. Starts vary, so the new time is averaged with the last one. */
export function rememberStart(id: string, ms: number, store: Pick<Storage, "getItem" | "setItem"> = localStorage): void {
  const last = lastStartMs(id, store);
  const next = last ? Math.round((last + ms) / 2) : Math.round(ms);
  try {
    store.setItem(KEY + id, String(next));
  } catch {
    // Storage full or blocked: the next start shows stages without a time.
  }
}
