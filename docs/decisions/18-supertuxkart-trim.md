# 18. Trim SuperTuxKart to one track and four karts

Date: 2026-12-20. Status: in force. The race itself is solo since [decision 26](26-streaming-buffers.md).

## Context

SuperTuxKart 1.5's Windows installer carries about 690 MB of game data. With the 217 MB Windows runtime, a first play would download about 900 MB.

## Decision

`.github/workflows/game-packages.yml` downloads the official `SuperTuxKart-1.5-installer-i686.exe` (SHA-256 pinned in `scripts/repack-supertuxkart.sh`), and `scripts/trim-supertuxkart.py` keeps the Around the Lighthouse track, four karts (Tux, Suzanne, Wilber, Puffy) and the files they reference, and halves every texture wider than 512 px. The game program is unchanged. It also adds `COPYING` and `README-wasmr.txt` with the licences, source links and changes. The result, `supertuxkart-1.5-wasmr2.zip`, is 94,771,715 bytes and is pinned in `profiles/supertuxkart.json`.

The game starts with its lighter graphics settings, set on its command line in the profile: no particles, no animated drivers, no shadows, no anisotropic filtering, no dynamic lights and no HD textures. The game runs as an emulated x86 PC at a few hundred million instructions per second (about 290 on the low-end test machine, [results](../results.md)), so the processor, not the graphics card, limits the frame rate; each of these settings saves processor work in every frame.

## Options considered

- The full game: about 7 times larger.
- Fewer rival karts: less work per frame, but a thinner race. [Decision 26](26-streaming-buffers.md) takes the race to no rivals, because each kart on screen adds geometry the game re-sends every frame.

## Consequences

- First play of SuperTuxKart downloads 311 MB (runtime plus game).
- The trimmed package is a modified copy under GPL-3.0-or-later and CC BY-SA, which brings licence duties: the licence text, a source pointer and a statement of changes ([credits](../credits-and-licences.md), open items).
- Frame rate is recorded per machine in [results](../results.md).

## Source

Commit `767a19e`; `scripts/trim-supertuxkart.py`; [audit 008](../audits/008-docs.md), L3 and L4.
