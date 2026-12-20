import { describe, expect, it } from "vitest";
import streamSource from "../public/engine/gl-stream.js?raw";

const ARRAY_BUFFER = 0x8892;
const STATIC_DRAW = 0x88e4;
const DYNAMIC_DRAW = 0x88e8;

/** A WebGL context stand-in with one bound buffer of `size` bytes, after gl-stream.js has patched its prototype. */
function context(size: number, usage = DYNAMIC_DRAW) {
  const calls: string[] = [];
  const buffer = {};
  class FakeGL {
    bufferSubData(_t: number, offset: number, src: Uint8Array) {
      calls.push(`sub ${offset} ${src.byteLength}`);
    }
    bufferData(_t: number, bytes: number, use: number) {
      calls.push(`data ${bytes} ${use}`);
    }
    getBufferParameter(_t: number, name: number) {
      return name === 0x8764 ? size : usage;
    }
    getParameter() {
      return buffer;
    }
  }
  new Function("window", streamSource)({ WebGL2RenderingContext: FakeGL });
  return { gl: new FakeGL(), calls };
}

describe("streamed buffer writes", () => {
  it("replaces the buffer's memory before every write once writes have wrapped to its start", () => {
    const { gl, calls } = context(100);
    gl.bufferSubData(ARRAY_BUFFER, 0, new Uint8Array(40));
    gl.bufferSubData(ARRAY_BUFFER, 40, new Uint8Array(40));
    gl.bufferSubData(ARRAY_BUFFER, 0, new Uint8Array(40));
    gl.bufferSubData(ARRAY_BUFFER, 40, new Uint8Array(40));
    expect(calls).toEqual(["sub 0 40", "sub 40 40", `data 100 ${DYNAMIC_DRAW}`, "sub 0 40", `data 100 ${DYNAMIC_DRAW}`, "sub 40 40"]);
  });

  it("leaves a rewrite of the start alone while the buffer has room", () => {
    const { gl, calls } = context(100);
    gl.bufferSubData(ARRAY_BUFFER, 0, new Uint8Array(20));
    gl.bufferSubData(ARRAY_BUFFER, 0, new Uint8Array(20));
    gl.bufferSubData(ARRAY_BUFFER, 20, new Uint8Array(20));
    expect(calls).toEqual(["sub 0 20", "sub 0 20", "sub 20 20"]);
  });

  it("never replaces a STATIC_DRAW buffer", () => {
    const { gl, calls } = context(100, STATIC_DRAW);
    gl.bufferSubData(ARRAY_BUFFER, 60, new Uint8Array(40));
    gl.bufferSubData(ARRAY_BUFFER, 0, new Uint8Array(40));
    gl.bufferSubData(ARRAY_BUFFER, 40, new Uint8Array(40));
    expect(calls).toEqual(["sub 60 40", "sub 0 40", "sub 40 40"]);
  });

  it("counts only the elements a write takes from its source", () => {
    const { gl, calls } = context(100);
    gl.bufferSubData(ARRAY_BUFFER, 60, new Uint8Array(20));
    // 4 floats from element 2 are 16 bytes; 80 + 16 fits, so this is not a wrap.
    (gl.bufferSubData as (...a: unknown[]) => void)(ARRAY_BUFFER, 0, new Float32Array(20), 2, 4);
    expect(calls.some((c) => c.startsWith("data"))).toBe(false);
  });
});
