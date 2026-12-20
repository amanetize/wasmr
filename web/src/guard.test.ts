import { describe, expect, it } from "vitest";
import guardSource from "../public/engine/guard.js?raw";
import { engineUrl, GAMES, type GameProfile } from "./catalog";

/** Run the engine-page guard against an address, as if framed by /play. Returns the address it keeps. */
function runGuard(url: string): string {
  const parsed = new URL(url, "https://wasmr.test");
  const location = { origin: parsed.origin, pathname: parsed.pathname, search: parsed.search, replace() {} };
  const top = { location: { origin: parsed.origin, pathname: "/play" } };
  const win = { top, stop() {} };
  let kept = "";
  const history = { replaceState: (_s: unknown, _t: string, u: string) => (kept = u) };
  const document = { documentElement: { replaceChildren() {}, appendChild() {} }, createElement: () => ({ textContent: "" }) };
  new Function("window", "location", "history", "document", guardSource)(win, location, history, document);
  return kept;
}

describe("engine-page guard", () => {
  it.each(GAMES.map((g) => [g.id, g] as const))("lets %s start with its settings unchanged", (_id, game) => {
    const url = engineUrl(game);
    const kept = runGuard(url);
    expect(Object.fromEntries(new URL(kept, "https://wasmr.test").searchParams)).toEqual(
      Object.fromEntries(new URL(url, "https://wasmr.test").searchParams),
    );
  });

  it("stops a game whose launch line is too long", () => {
    const game = GAMES.find((g) => g.id === "maxpayne") as GameProfile;
    const long: GameProfile = { ...game, launch: { ...game.launch, setup: [...(game.launch.setup ?? []), "x".repeat(300)] } };
    expect(() => runGuard(engineUrl(long))).toThrow(/blocked/);
  });
});
