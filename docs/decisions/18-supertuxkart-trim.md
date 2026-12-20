# 18. Trim SuperTuxKart to one track and four karts

Date: 2026-12-20. Status: in force.

## Context

SuperTuxKart 1.5's Windows installer carries about 690 MB of game data. With the 217 MB Windows runtime, a first play would download about 900 MB.

## Decision

`.github/workflows/game-packages.yml` downloads the official `SuperTuxKart-1.5-installer-i686.exe` (SHA-256 pinned in `scripts/repack-supertuxkart.sh`), and `scripts/trim-supertuxkart.py` keeps the Around the Lighthouse track, four karts (Tux, Suzanne, Wilber, Puffy) and the files they reference, and halves every texture wider than 512 px. The game program is unchanged. The result, `supertuxkart-1.5-wasmr1.zip`, is 94,758,766 bytes and is pinned in `profiles/supertuxkart.json`.

## Options considered

- The full game: about 7 times larger.

## Consequences

- First play of SuperTuxKart downloads 311 MB (runtime plus game).
- The trimmed package is a modified copy under GPL-3.0-or-later and CC BY-SA, which brings licence duties: the licence text, a source pointer and a statement of changes ([credits](../credits-and-licences.md), open items).
- Frame rate on a desktop machine is not yet recorded ([results](../results.md)).

## Source

Commit `767a19e`; `scripts/trim-supertuxkart.py`; [audit 008](../audits/008-docs.md), L3 and L4.
