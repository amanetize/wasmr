import { describe, expect, it } from "vitest";
import { bootEstimate, bootStage, lastStartMs, rememberStart, stageText } from "./boot-progress";

function memory(): Pick<Storage, "getItem" | "setItem"> {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe("bootStage", () => {
  it("follows the engine log", () => {
    expect(bootStage(null, false)).toBe("engine");
    expect(bootStage("Resolution set to: 1024x768", false)).toBe("engine");
    expect(bootStage("[WASM JIT] first JIT block executed, tableIdx: 1", false)).toBe("windows");
    expect(bootStage("first JIT block executed\nShowing Window", false)).toBe("window");
    expect(bootStage("Showing Window\nerr:winediag:wined3d_dll_init loaded", false)).toBe("graphics");
    expect(bootStage("anything", true)).toBe("finishing");
  });

  it("names each stage for the player", () => {
    expect(stageText("window", "Max Payne")).toBe("Opening Max Payne");
  });
});

describe("bootEstimate", () => {
  it("uses the last start's time and never runs past the end", () => {
    expect(bootEstimate("windows", 30_000, 60_000)).toEqual({ fraction: 0.5, leftMs: 30_000 });
    const late = bootEstimate("graphics", 90_000, 60_000);
    expect(late.fraction).toBeLessThan(1);
    expect(late.leftMs).toBeNull();
  });

  it("falls back to each stage's share without an earlier start", () => {
    expect(bootEstimate("window", 10_000, null)).toEqual({ fraction: 0.45, leftMs: null });
  });

  it("keeps a stage's share when the time says less", () => {
    expect(bootEstimate("finishing", 1_000, 60_000).fraction).toBe(0.9);
  });
});

describe("start times", () => {
  it("averages the new start with the last one", () => {
    const store = memory();
    expect(lastStartMs("stk", store)).toBeNull();
    rememberStart("stk", 60_000, store);
    expect(lastStartMs("stk", store)).toBe(60_000);
    rememberStart("stk", 40_000, store);
    expect(lastStartMs("stk", store)).toBe(50_000);
  });
});
