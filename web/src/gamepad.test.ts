import { describe, expect, it } from "vitest";
import { GAMES } from "./catalog";
import { defaultMapping, loadMapping, PadInput, type PadTarget } from "./gamepad";

const hl = GAMES.find((g) => g.id === "halflife")!;
const stk = GAMES.find((g) => g.id === "supertuxkart")!;

function pad(pressed: number[] = [], axes = [0, 0, 0, 0], values: Record<number, number> = {}) {
  return {
    buttons: Array.from({ length: 17 }, (_, i) => ({
      pressed: pressed.includes(i) || (values[i] ?? 0) > 0.5,
      value: values[i] ?? (pressed.includes(i) ? 1 : 0),
      touched: false,
    })),
    axes,
  };
}

function recorder() {
  const log: string[] = [];
  const target: PadTarget = {
    key: (a, down) => log.push(`${down ? "down" : "up"} ${a.code}`),
    mouseButton: (b, down) => log.push(`${down ? "down" : "up"} mouse${b}`),
    mouseMove: (dx, dy) => log.push(`move ${Math.sign(dx)} ${Math.sign(dy)}`),
  };
  return { log, target };
}

describe("PadInput", () => {
  it("presses and releases mapped buttons once", () => {
    const { log, target } = recorder();
    const input = new PadInput(target, defaultMapping(hl));
    input.poll(pad([0]), 0); // A -> Space
    input.poll(pad([0]), 16);
    input.poll(pad([]), 32);
    expect(log).toEqual(["down Space", "up Space"]);
  });
  it("treats triggers as mouse buttons with hysteresis", () => {
    const { log, target } = recorder();
    const input = new PadInput(target, defaultMapping(hl));
    input.poll(pad([], undefined, { 7: 0.6 }), 0);
    input.poll(pad([], undefined, { 7: 0.4 }), 16); // still held (above release)
    input.poll(pad([], undefined, { 7: 0.2 }), 32);
    expect(log).toEqual(["down mouse0", "up mouse0"]);
  });
  it("turns the left stick into movement keys", () => {
    const { log, target } = recorder();
    const input = new PadInput(target, defaultMapping(hl));
    input.poll(pad([], [0, -0.9, 0, 0]), 0);
    input.poll(pad([], [0.9, 0, 0, 0]), 16);
    expect(log).toEqual(["down KeyW", "up KeyW", "down KeyD"]);
  });
  it("moves the mouse with the right stick, and inverts Y when asked", () => {
    const { log, target } = recorder();
    const m = { ...defaultMapping(hl), invertY: true };
    const input = new PadInput(target, m);
    input.poll(pad([], [0, 0, 1, 1]), 0);
    input.poll(pad([], [0, 0, 1, 1]), 50);
    expect(log).toEqual(["move 1 -1"]);
  });
  it("releases everything it holds", () => {
    const { log, target } = recorder();
    const input = new PadInput(target, defaultMapping(hl));
    input.poll(pad([0, 7], [0, -1, 0, 0]), 0);
    log.length = 0;
    input.releaseAll();
    expect(log.sort()).toEqual(["up KeyW", "up Space", "up mouse0"]);
  });
  it("holds a key while any input mapped to it is held", () => {
    const { log, target } = recorder();
    const input = new PadInput(target, defaultMapping(stk)); // RT, D-pad up and stick up all press ArrowUp
    input.poll(pad([], undefined, { 7: 1 }), 0);
    input.poll(pad([], [0, -0.9, 0, 0], { 7: 1 }), 16);
    input.poll(pad([], [0, 0, 0, 0], { 7: 1 }), 32);
    expect(log).toEqual(["down ArrowUp"]);
    input.poll(pad([12], [0, 0, 0, 0], { 7: 1 }), 48);
    input.poll(pad([12]), 64);
    expect(log).toEqual(["down ArrowUp"]);
    input.poll(pad(), 80);
    expect(log).toEqual(["down ArrowUp", "up ArrowUp"]);
  });
  it("releases a shared key once", () => {
    const { log, target } = recorder();
    const input = new PadInput(target, defaultMapping(stk));
    input.poll(pad([12], [0, -0.9, 0, 0], { 7: 1 }), 0);
    input.releaseAll();
    expect(log).toEqual(["down ArrowUp", "up ArrowUp"]);
  });
});

describe("loadMapping", () => {
  it("falls back to defaults on damaged or foreign values", () => {
    const store = (v: string) => ({ getItem: () => v });
    expect(loadMapping(hl, store("{bad"))).toEqual(defaultMapping(hl));
    const m = loadMapping(
      hl,
      store(JSON.stringify({ buttons: { A: { type: "key", code: "Nope" }, B: { type: "mouse", button: 2 } }, sensitivity: 99 })),
    );
    expect(m.buttons.A).toEqual(defaultMapping(hl).buttons.A);
    expect(m.buttons.B).toEqual({ type: "mouse", button: 2 });
    expect(m.sensitivity).toBe(10);
  });
});
