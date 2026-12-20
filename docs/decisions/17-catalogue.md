# 17. The catalogue: four good-looking games, best first

Date: 2026-12-20. Status: in force. Supersedes "ship complete games", the Max Payne first-game pick and the 12-game library.

## Context

The catalogue exists to show that real Windows PC games run in a browser through wasmr's engine ([29](29-scope.md)). Each game must be legal to host ([19](19-legal-sources-only.md)), run well under emulation, and look good next to the others, because the first screen a visitor sees is the shelf.

## Decision

Four games, ordered best first by each profile's `order`: SuperTuxKart 1.5, Max Payne demo, Half-Life: Uplink, Caesar III demo. Half-Life starts at 1024x768; Max Payne and SuperTuxKart pick a size of the screen's shape ([25](25-screen-shaped-resolution.md)).

## Options considered

Games tried and rejected, with the reason:

| Game | Reason |
| --- | --- |
| OpenArena | Wine loaded and the processor was busy, but no window appeared in more than 2 minutes |
| Age of Empires | Failed with a DirectDraw error |
| Need for Speed: Hot Pursuit 2 demo | Ran to its menus but never captured the mouse |
| Eight simpler games (Outpost 2, Norse by Norse West, Monster Truck Madness, Castle of the Winds, two pinball games, Pac-Man, SkiFree) | Ran, but their low resolution and pixel art undersold the engine next to the 3D games |
| Luanti and Minetest 0.4 (emulated) | Did not start under the engine |
| Oolite 1.88 | Loaded fully in 22 s, but the browser rejects its older OpenGL drawing calls, which the engine passes straight through, so the screen stays black |
| Spider-Man demo | Its licence does not allow hosting, and its download host blocks requests from other sites |
| GTA 1 and 2, Daggerfall | Free to download, but no licence allows anyone else to host them |
| Rigs of Rods | Over the 200 MB limit for one game, and its bundled vehicles carry mixed licences |

Other options:

- Keep all twelve working games: more variety, but most of the shelf looked like 1990s pixel art.
- Ship complete games only: SuperTuxKart's full data (690 MB) is too large for a first play ([18](18-supertuxkart-trim.md)).

## Consequences

- The engine's emulated speed (about 120 to 1,650 MIPS across the tested machines, roughly a 1999 to 2002 PC) caps the choice at games from about 1999 to 2006, or lighter modern games such as trimmed SuperTuxKart.
- An OpenGL game that draws in the older style needs a change to the engine's OpenGL layer before it can run.

## Source

Phase 2 shortlist in [results](../results.md); commits `7714f6c`, `767a19e`, `545a019`; [audit 008](../audits/008-docs.md), D20 and D21.
