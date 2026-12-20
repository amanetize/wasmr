# 26. Give streamed graphics buffers fresh memory when they wrap

Date: 2026-12-20. Status: in force.

## Context

SuperTuxKart ran at about 30 fps with a regular stutter: three or four quick frames, then a frame of about 100 ms. Over 15 s in Brave on an Intel Mac, the page spent about 8 s inside WebGL `bufferSubData`, with the longest calls blocking the page for 20 to 36 ms each.

Wine's Direct3D layer streams each draw's vertices and indices through one shared buffer: it writes one after another and starts again at the beginning when the next write would not fit. On a desktop driver that restart asks for fresh memory, and the frames still queued on the graphics card keep reading the old memory. Boxedwine passes these writes to WebGL, which has no such request, so the restart overwrites memory the queued frames are still reading, and the browser stops the page until the graphics card has finished them.

## Decision

`web/public/engine/gl-stream.js` runs on the engine page before Boxedwine. When a write goes to the start of a buffer, the previous write did not leave room for it, and the buffer is not `STATIC_DRAW`, it first replaces the buffer's memory with `bufferData` of the same size. The write then lands in new memory and the queued frames keep the old one.

## Options considered

- Replace the memory on every write to the start of a buffer: the same result in the test, but it would also clear buffers that a game updates in place.
- More temporary buffers in the engine's own client-array code: that code was not in use in SuperTuxKart, so it changed nothing.
- A lower resolution for SuperTuxKart: fewer pixels do not remove the wait.

## Consequences

- SuperTuxKart in the same browser and machine, measured over 8 to 12 s of a race: 28 to 31 fps with 50 to 100 frames over 50 ms and stalls up to 290 ms before; 40 to 52 fps with at most 3 frames over 50 ms and no frame over 67 ms after.
- The change is in the browser's WebGL calls, so it applies to every game and to any engine build. A game that writes at the start of a dynamic buffer it still draws from after a wrap would lose that buffer's older contents. With the change applied in the same browser, Max Payne's menu and tutorial level drew correctly (its Direct3D layer streams the same way), and Half-Life: Uplink and Caesar III never wrapped a buffer.

## Source

`web/public/engine/gl-stream.js`; `scripts/stage-site.sh`; `web/src/gl-stream.test.ts`; [results](../results.md), Per-game results.
