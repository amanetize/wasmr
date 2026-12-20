import { describe, expect, it } from "vitest";
import { artName, widthsFor } from "./images";

describe("artName", () => {
  it("strips the folder and extension", () => {
    expect(artName("keyart/maxpayne.jpg")).toBe("maxpayne");
    expect(artName("boxart/supertuxkart.jpg")).toBe("supertuxkart");
  });
});

describe("widthsFor", () => {
  it("never lists a width wider than the original", () => {
    expect(widthsFor("keyart", 2560)).toEqual([960, 1600, 2560]);
    expect(widthsFor("keyart", 1600)).toEqual([960, 1600]);
    expect(widthsFor("boxart", 661)).toEqual([240, 480]);
  });
  it("keeps the smallest width for a tiny original", () => {
    expect(widthsFor("boxart", 200)).toEqual([240]);
  });
});
