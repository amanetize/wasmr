# 26. Give streamed graphics buffers fresh memory, and race SuperTuxKart alone

Date: 2026-12-20. Status: in force.

## Context

SuperTuxKart drew about 5 new frames a second in a race with four karts, and the page froze for about 100 ms every few browser frames. In Brave on an Intel Mac, each game frame re-sent about 7 MB of vertex and index data in about 530 WebGL `bufferSubData` writes, and those writes took about 140 ms of the 200 ms frame.

Wine's Direct3D layer streams each draw's vertices and indices through one shared buffer: it writes one range after another, draws from the range it just wrote, and starts again at the beginning when the next write would not fit. On a desktop driver these writes are marked as never touching data a queued draw still needs, so they don't wait. Boxedwine passes them to WebGL, which has no such mark, so the browser waits for the graphics card to finish the queued draws that use the buffer before it takes each write.

## Decision

- `web/public/engine/gl-stream.js` runs on the engine page before Boxedwine. A buffer that is not `STATIC_DRAW` and has wrapped to its start once is treated as a stream. Before each write to it, the script replaces the buffer's memory with `bufferData` of the same size, so queued draws keep the old memory and the write goes to new memory without waiting.
- SuperTuxKart races alone (`--numkarts=1`), three laps against the clock. Every kart on screen adds geometry that the game re-sends each frame.

## Options considered

- Replace the memory only when writes wrap to the start (the first version of this decision): the page stopped freezing, but the game stayed at about 5 frames a second.
- Keep three rivals: about 9 frames a second with the fix.
- One rival: not measured.
- More temporary buffers in the engine's own client-array code: that code was not in use in SuperTuxKart.
- A lower resolution: fewer pixels do not reduce the data sent each frame.

## Consequences

- Measured in game frames (frames the game cleared and presented), at the race start in the same browser and machine: four karts 5 frames a second before, 8 to 9 with the fix; one kart 11 before, 35 to 37 with the fix. [Results](../results.md) has the numbers while driving.
- The change is in the browser's WebGL calls, so it applies to every game. A game that writes part of a streamed buffer and then draws from an older part would draw from empty memory. Max Payne streams the same way and drew correctly; Half-Life: Uplink and Caesar III never stream.
- The race has no rivals, only the clock, the track and its power-ups.

## Source

`web/public/engine/gl-stream.js`; `scripts/stage-site.sh`; `web/src/gl-stream.test.ts`; `profiles/supertuxkart.json`.
