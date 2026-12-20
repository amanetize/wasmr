import { describe, expect, it } from "vitest";
import { GAMES } from "./catalog";

/** WCAG contrast ratio between two #rrggbb colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("profiles", () => {
  it.each(GAMES.map((g) => [g.id, g.accent] as const))("%s accent keeps white button text readable (4.5:1)", (_id, accent) => {
    expect(accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(contrast(accent, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});
