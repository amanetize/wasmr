import { describe, expect, it } from "vitest";
import { readObjectMap } from "./local";

const store = (value: string | null) => ({ getItem: () => value });

describe("readObjectMap", () => {
  it("reads a map of objects", () => {
    expect(readObjectMap("k", store('{"a":{"n":1}}'))).toEqual({ a: { n: 1 } });
  });
  it("treats missing, damaged and non-object values as empty", () => {
    for (const v of [null, "{bad", "null", "[]", "42", '"x"']) expect(readObjectMap("k", store(v))).toEqual({});
  });
  it("drops entries that aren't objects", () => {
    expect(readObjectMap("k", store('{"a":null,"b":3,"c":{"ok":true}}'))).toEqual({ c: { ok: true } });
  });
});
