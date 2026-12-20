# 25. Start a game at a resolution of the screen's shape

Date: 2026-12-20. Status: in force.

## Context

Every game started at 1024x768, a 4:3 picture. On a 16:10 laptop screen in fullscreen this leaves black bars at the sides, and Max Payne's menu draws its own wide band inside that picture, so it looked like a small window in the middle of the screen.

## Decision

- A profile may list `altResolutions` next to its `resolution`. At launch wasmr picks the one whose width-to-height ratio is closest to the screen's (`pickResolution` in `web/src/catalog.ts`).
- `{width}` and `{height}` in a profile's `args` and `setup` lines become the picked size, so the game and the engine use the same one.
- Max Payne: 1024x768, 1280x800 or 1280x720. SuperTuxKart: 1024x768, 1152x720 or 1024x576, sizes with about the same number of pixels, so the frame rate does not drop.
- Half-Life: Uplink and Caesar III stay at their 4:3 sizes: the 1999 demo and Caesar III offer only 4:3 modes. They fill the screen's height with bars at the sides.

## Options considered

- Stretch the 4:3 picture to the screen: fills it, but everything looks wider than it should.
- Let the player choose a resolution: one more setting for a demo that should just start.

## Consequences

- The resolution follows the screen, not the window. In a window that is not the screen's shape there are thin bars.
- A game started on one screen and moved to another keeps its first resolution until it restarts.

## Source

Commit `b0ebd71`; `pickResolution` in `web/src/catalog.ts`; `altResolutions` in `profiles/maxpayne.json` and `profiles/supertuxkart.json`; [results](../results.md), Per-game results.
