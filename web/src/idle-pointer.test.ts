import { afterEach, describe, expect, it, vi } from "vitest";
import { IdlePointer } from "./idle-pointer";

describe("IdlePointer", () => {
  afterEach(() => vi.useRealTimers());

  it("hides the pointer after 2 s without movement and shows it on the next move", () => {
    vi.useFakeTimers();
    const states: boolean[] = [];
    const idle = new IdlePointer((v) => states.push(v));
    idle.start();
    vi.advanceTimersByTime(1999);
    expect(states.at(-1)).toBe(false);
    vi.advanceTimersByTime(1);
    expect(states.at(-1)).toBe(true);
    idle.moved();
    expect(states.at(-1)).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(states.at(-1)).toBe(true);
  });

  it("does nothing until started and shows the pointer when stopped", () => {
    vi.useFakeTimers();
    const states: boolean[] = [];
    const idle = new IdlePointer((v) => states.push(v));
    idle.moved();
    vi.advanceTimersByTime(5000);
    expect(states).toEqual([]);
    idle.start();
    vi.advanceTimersByTime(2000);
    idle.stop();
    vi.advanceTimersByTime(5000);
    expect(states.at(-1)).toBe(false);
  });
});
