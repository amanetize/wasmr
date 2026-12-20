import { describe, expect, it } from "vitest";
import { artName } from "./images";

describe("artName", () => {
  it("strips the folder and extension", () => {
    expect(artName("keyart/maxpayne.jpg")).toBe("maxpayne");
    expect(artName("boxart/supertuxkart.jpg")).toBe("supertuxkart");
  });
});
