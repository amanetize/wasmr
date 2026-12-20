import { describe, expect, it } from "vitest";
import { engineUrl, GAMES, type GameProfile, pickResolution } from "./catalog";

const base = GAMES[0];
const game = (launch: Partial<GameProfile["launch"]>): GameProfile => ({ ...base, launch: { ...base.launch, ...launch } });

describe("pickResolution", () => {
  const wide = game({ resolution: "1024x768", altResolutions: ["1280x800", "1280x720"] });

  it("picks the resolution closest to the screen's shape", () => {
    expect(pickResolution(wide, 1512, 982)).toBe("1280x800");
    expect(pickResolution(wide, 1920, 1080)).toBe("1280x720");
    expect(pickResolution(wide, 1024, 768)).toBe("1024x768");
  });

  it("keeps the profile's resolution when there is no other or no screen size", () => {
    expect(pickResolution(game({ resolution: "800x600", altResolutions: undefined }), 1920, 1080)).toBe("800x600");
    expect(pickResolution(wide, 0, 0)).toBe("1024x768");
  });
});

describe("engineUrl", () => {
  it("puts the picked size into the arguments, setup lines and engine resolution", () => {
    const g = game({ program: "g.exe", args: "--size={width}x{height}", setup: ["reg add k /v W /d {width}"], resolution: "1024x768" });
    const q = new URL(engineUrl(g, "1280x800"), "https://x").searchParams;
    expect(q.get("resolution")).toBe("1280x800");
    expect(q.get("args")).toContain("reg add k /v W /d 1280");
    expect(q.get("args")).toContain("g.exe --size=1280x800");
  });
});
