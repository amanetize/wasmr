# Boxedwine JIT cache experiment (2026-12-19)

**Question:** Boxedwine can load a pre-built JIT cache (`wasm-jit-modules.zip`, or `<app>-jit-modules.zip`): x86 blocks already translated to WebAssembly in an earlier run. Does shipping one make games start faster?

**Method:**
- Recorded a cache by playing Half-Life: Uplink with `jit-record=true` to its first screen, plus 15 s. The engine's `saveJitModules()` exported it.
- Timed "Start Windows" to "Click to play" on the local server, with packages already installed.
- Measured main-thread busy time (Chrome's TaskDuration) over the start plus 20 s on the first screen.
- Machine: Apple M4, Chrome.

| | Start (s) | Main thread busy (s) |
| --- | --- | --- |
| No cache | 18.8, 19.5, 16.6 | 36.5 |
| Recorded cache (26,486 blocks, 36 MB) | 19.3, 18.8, 19.6 | 39.3 |

**Result:** no gain. Start-up is not bound by JIT translation, and the cache would add 36 MB to every first download. Not shipped.

**What ships instead:** empty cache files, made by `scripts/stage-site.sh`. The engine reads an empty zip as "no cache" instead of logging a 404.

**Not tried:** the upstream optimizing pipeline (`boxedwine-wasm-jit-cache-pipeline.mjs`, which groups blocks and optimizes them with Binaryen). It targets in-game speed rather than start-up and needs its own study.
