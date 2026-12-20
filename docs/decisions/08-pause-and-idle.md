# 08. Pause when hidden or idle; never unload

Date: 2026-12-19, changed 2026-12-20. Status: in force. Supersedes the plan to stop the emulator after 15 minutes idle.

## Context

The System Shock 2 demo, left untouched for about an hour in a hidden pane, still used 73% CPU, 23% on the GPU process and 2.7 GB of RAM (2026-12-19). Boxedwine's main loop is not driven by `requestAnimationFrame`, so the browser does not pause it.

## Decision

- Tab hidden for 30 s: call `Module.pauseMainLoop()` and suspend audio. Showing the tab again carries on.
- No input for 5 minutes while visible: pause the same way. The next key, click, mouse move or controller press carries on.
- Show nothing while paused. A card asking to resume was dropped on 2026-12-20: it was one more click for the player and gave nothing back.
- Never unload the game automatically.

## Options considered

- Stop the emulator after 15 minutes idle: frees RAM, but loses unsaved progress and costs a full restart.
- Pause at once when hidden: interrupts quick tab switches.
- A "Paused" card with a Resume button: tells the player what happened, but costs a click every time they come back.

## Consequences

- Measured on Max Payne, 2026-12-19: 105% CPU and 1.68 GB running, 4.7% CPU paused ([results](../results.md)).
- RAM stays allocated while paused.

## Source

Phase 5 record, folded into [results](../results.md); `web/src/play.ts` (`HIDDEN_PAUSE_MS`, `IDLE_PAUSE_MS`).
