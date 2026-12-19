import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration } from "./format";

describe("formatBytes", () => {
  it("uses the largest sensible unit", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(52_000)).toBe("52 KB");
    expect(formatBytes(136_027_034)).toBe("136 MB");
    expect(formatBytes(2_400_000_000)).toBe("2.4 GB");
  });
});

describe("formatDuration", () => {
  it("rounds to whole seconds and minutes", () => {
    expect(formatDuration(0.2)).toBe("1 s");
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(120)).toBe("2 min");
    expect(formatDuration(135)).toBe("2 min 15 s");
  });
  it("shows a dash for unknown times", () => {
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe("–");
    expect(formatDuration(-1)).toBe("–");
  });
});
