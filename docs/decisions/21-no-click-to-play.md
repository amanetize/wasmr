# 21. No "Click to play" overlay; capture the mouse on the first press in the game

Date: 2026-12-20. Status: in force. Supersedes the plan to boot the game, then show "Click to play".

## Context

The engine opens audio only after a click inside its own frame, and pointer lock needs a user gesture. A transparent "Click to play" veil over the game handled both, until a bug with the veil was reproduced in Brave on macOS (commit `f29faf3`).

## Decision

Remove the overlay. The loader lifts when the game is ready; the first press in the game frame starts sound and, if the game hides its own cursor, captures the mouse.

## Consequences

- Games played without the mouse (SuperTuxKart) hide the resting pointer after 2 s without movement ([audit 006](../audits/006-player.md), P13; manual macOS check still open).

## Source

Commit `f29faf3`; [audit 006](../audits/006-player.md).
