# 17. The catalogue: four good-looking games, best first

Date: 2026-12-20. Status: in force. Supersedes "ship complete games", the Max Payne first-game pick, and the 12-game library.

## Context

The project's goal is to show that real Windows PC games run in a browser. The catalogue went through four stages:

1. Phase 2 shortlist (2026-12-19): Max Payne demo, Need for Speed: Hot Pursuit 2 demo, Half-Life: Uplink and OpenArena. OpenArena never drew a frame in more than 2 minutes and was parked. Max Payne was picked first for its graphics.
2. Twelve games (2026-12-20): nine simpler games from Boxedwine's tested demos were added (Caesar III, Outpost 2, Norse by Norse West, Monster Truck Madness, Castle of the Winds, two pinball games, Pac-Man, SkiFree). Age of Empires was tried and failed with a DirectDraw error. Need for Speed never captured the mouse and was greyed out.
3. SuperTuxKart 1.5 (2025) was added as a recent, open-source 3D game ([18](18-supertuxkart-trim.md)).
4. Four games (2026-12-20, commit `545a019`): the low-resolution and pixel-art games were removed because they looked dated next to the 3D ones.

## Decision

Four games, ordered best first by each profile's `order`: SuperTuxKart 1.5, Max Payne demo, Half-Life: Uplink, Caesar III demo. Half-Life starts at 1024x768; Max Payne and SuperTuxKart pick a size of the screen's shape ([25](25-screen-shaped-resolution.md)).

## Options considered

- Keep all twelve: more variety, but most of the shelf looked like 1990s pixel art and undersold what the engine can do.
- Ship complete games only: dropped once SuperTuxKart's full data (690 MB) proved too large for a first play.

## Consequences

- The engine's emulated speed (600 to 1,650 MIPS measured, roughly a 1999 to 2002 PC) caps the choice at games from about 1999 to 2006, or lighter modern games like trimmed SuperTuxKart.
- Every hosted game must still meet [19](19-legal-sources-only.md).

## Source

Phase 2 shortlist in [results](../results.md); commits `7714f6c`, `767a19e`, `545a019`; [audit 008](../audits/008-docs.md), D20 and D21.
