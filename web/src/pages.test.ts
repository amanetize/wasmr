import { describe, expect, it } from "vitest";
import html from "../index.html?raw";
import { GAMES } from "./catalog";
import { artName, widthsFor } from "./images";

describe("library page", () => {
  const first = [...GAMES].sort((a, b) => a.order - b.order)[0];

  it("preloads the key art of the first game in the library", () => {
    const pic = html.match(/<picture data-game="([^"]+)"[\s\S]*?<\/picture>/);
    expect(pic?.[1]).toBe(first.id);
    const name = artName(first.keyart.src);
    for (const w of widthsFor("keyart", first.keyart.width)) expect(pic?.[0]).toContain(`/img/keyart/${name}-${w}.avif ${w}w`);
    expect(pic?.[0]).toContain(`width="${first.keyart.width}" height="${first.keyart.height}"`);
    expect(pic?.[0]).toContain(`object-position: ${first.keyart.position}`);
  });
});

describe("art files", () => {
  const files = new Set(Object.keys(import.meta.glob("../public/img/*/*")).map((f) => f.replace("../public", "")));
  it("exist for every width a page asks for", () => {
    for (const g of GAMES) {
      for (const [kind, art] of [
        ["keyart", g.keyart],
        ["boxart", g.boxart],
      ] as const) {
        for (const w of widthsFor(kind, art.width)) {
          for (const ext of ["avif", "webp"]) expect(files).toContain(`/img/${kind}/${artName(art.src)}-${w}.${ext}`);
        }
      }
    }
  });
});
