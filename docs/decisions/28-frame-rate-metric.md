# 28. Frame rate counts frames the game drew

Date: 2026-12-20. Status: in force. Replaces the earlier count of browser frames in which the engine drew.

## Context

The engine splits one game frame across several browser animation frames, so counting browser frames in which the engine drew reports far more than the game's real rate. In SuperTuxKart with four karts, the browser count read 28 to 31 fps while the game finished about 5 frames a second, and a fix that only smoothed the browser frames looked like a large speed-up.

## Decision

A frame rate is the number of frames the game cleared and presented to the screen per second, counted over at least 6 seconds, with the scene named. Browser frame timing is reported separately and only as smoothness.

## Options considered

- Browser animation frames: easy to measure, but not what a player sees.
- The engine's MIPS: measures the emulated processor, not the picture.

## Consequences

- The frame rates measured before this decision are marked as browser frames in [results](../results.md). SuperTuxKart has game-frame numbers; Max Payne, Half-Life: Uplink and Caesar III have not been measured this way yet.
- [Decision 26](26-streaming-buffers.md) is measured this way.

## Source

[Results](../results.md); [decision 26](26-streaming-buffers.md).
