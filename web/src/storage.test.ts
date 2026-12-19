import { describe, expect, it } from "vitest";
import { GAMES } from "./catalog";
import { othersInstalled, planBytes, type StorageSummary } from "./storage";

const [a, b, c] = GAMES;
const summary: StorageSummary = {
  runtime: 216_597_433,
  games: new Map([
    [a.id, { gameFiles: 100, saves: 10, hasSaves: true }],
    [b.id, { gameFiles: 200, saves: 0, hasSaves: false }],
    [c.id, { gameFiles: 0, saves: 5, hasSaves: true }],
  ]),
  usage: null,
  quota: null,
  persisted: null,
};

describe("planBytes", () => {
  it("adds only what is ticked", () => {
    expect(planBytes({ games: [a], gameFiles: true, saves: false, runtime: false }, summary)).toBe(100);
    expect(planBytes({ games: [a, c], gameFiles: true, saves: true, runtime: false }, summary)).toBe(115);
    expect(planBytes({ games: [b], gameFiles: false, saves: false, runtime: true }, summary)).toBe(216_597_433);
  });
});

describe("othersInstalled", () => {
  it("counts other games whose files are stored (they still need the runtime)", () => {
    expect(othersInstalled(summary, [a.id])).toBe(1);
    expect(othersInstalled(summary, [a.id, b.id])).toBe(0);
  });
});
