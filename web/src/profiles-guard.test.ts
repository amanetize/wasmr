import { describe, expect, it } from "vitest";
import guardSource from "../public/engine/guard.js?raw";
import { engineUrl, GAMES, type GameProfile } from "./catalog";

/**
 * Run public/engine/guard.js as the engine page would, framed by /play, with the given address.
 * Returns the address the guard rewrote to, or throws when the guard halts the page.
 */
function runGuard(address: string): string {
  const url = new URL(address, "https://wasmr.pages.dev");
  let rewritten = "";
  const location = {
    origin: url.origin,
    pathname: url.pathname,
    search: url.search,
    replace() {},
  };
  const win = { stop() {}, top: { location: { origin: url.origin, pathname: "/play" } } };
  const history = { replaceState: (_s: unknown, _t: string, to: string) => (rewritten = to) };
  const document = {
    documentElement: { replaceChildren() {}, appendChild() {} },
    createElement: () => ({ textContent: "" }),
  };
  new Function("window", "location", "history", "document", guardSource)(win, location, history, document);
  return rewritten;
}

describe("every game's launch settings pass the engine page guard", () => {
  it.each(GAMES.map((g) => [g.id, g] as const))("%s", (_id, game) => {
    const address = engineUrl(game);
    expect(runGuard(address)).toBe(address);
  });
});

describe("the guard check itself", () => {
  const base = GAMES[0];
  const withLaunch = (launch: Partial<GameProfile["launch"]>): GameProfile => ({ ...base, launch: { ...base.launch, ...launch } });

  it("fails a setting with a character the guard refuses", () => {
    expect(() => runGuard(engineUrl(withLaunch({ args: "-a; rm" })))).toThrow("engine page blocked");
  });

  it("fails a setup line that makes the command line too long", () => {
    expect(() => runGuard(engineUrl(withLaunch({ setup: [`reg add ${"x".repeat(1000)}`] })))).toThrow("engine page blocked");
  });
});

describe("every resolution a game can start at passes the guard", () => {
  const cases = GAMES.flatMap((g) => (g.launch.altResolutions ?? []).map((r) => [g.id, r, g] as const));
  it.each(cases.length ? cases : [["none", "", GAMES[0]] as const])("%s at %s", (_id, resolution, game) => {
    const address = engineUrl(game, resolution || game.launch.resolution);
    expect(runGuard(address)).toBe(address);
    expect(address).not.toMatch(/%7B(width|height)%7D/);
  });
});
