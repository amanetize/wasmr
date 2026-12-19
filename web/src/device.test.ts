import { describe, expect, it } from "vitest";
import { GAMES } from "./catalog";
import { type DeviceInfo, inAppBrowser, rowsFor, verdict } from "./device";

describe("inAppBrowser", () => {
  const cases: [string, string | null][] = [
    ["Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0.0.0", "Instagram"],
    ["Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/440.0.0]", "Facebook"],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/131.0 Mobile musical_ly_2023", "TikTok"],
    ["Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 Safari Line/14.1.0", "LINE"],
    ["Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36", "an in-app browser"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/159.0.0.0 Safari/537.36", null],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/159.0 Safari/537.36 Edg/159.0", null],
  ];
  it.each(cases)("%s", (ua, expected) => {
    expect(inAppBrowser(ua)).toBe(expected);
  });
});

const fast: DeviceInfo = {
  browser: "Chrome 159",
  browserOk: true,
  mobile: false,
  cores: 10,
  memoryGB: 8,
  gpu: "Apple M4",
  webgl2: true,
  isolated: true,
  storageFreeBytes: 40e9,
  cpuScore: 1.5,
};

describe("rowsFor and verdict", () => {
  const game = GAMES[0];
  it("is ready on a capable desktop", () => {
    expect(verdict(rowsFor(fast, game, 300e6))).toBe("ready");
  });
  it("warns when the processor is a bit slow", () => {
    expect(verdict(rowsFor({ ...fast, cpuScore: game.requirements.cpuScore * 0.8 }, game, 300e6))).toBe("slow");
  });
  it("blocks phones, old browsers and missing WebGL 2", () => {
    expect(verdict(rowsFor({ ...fast, mobile: true }, game, 0))).toBe("unsupported");
    expect(verdict(rowsFor({ ...fast, browserOk: false }, game, 0))).toBe("unsupported");
    expect(verdict(rowsFor({ ...fast, webgl2: false }, game, 0))).toBe("unsupported");
  });
  it("blocks when the download won't fit", () => {
    expect(verdict(rowsFor({ ...fast, storageFreeBytes: 100e6 }, game, 300e6))).toBe("unsupported");
  });
});
