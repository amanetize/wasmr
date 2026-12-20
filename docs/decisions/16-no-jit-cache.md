# 16. Ship empty JIT cache files, not a recorded cache

Date: 2026-12-19. Status: in force.

## Context

Boxedwine can load a pre-built JIT cache of x86 blocks already translated to WebAssembly. Shipping one might speed up start.

## Decision

Ship empty cache files, made by `scripts/stage-site.sh`. The engine reads an empty zip as "no cache" instead of logging a 404.

## Options considered

A recorded cache for Half-Life: Uplink (26,486 blocks, 36 MB) was measured against no cache, 3 runs each, on the local server:

| | Start (s) | Main thread busy (s) |
| --- | --- | --- |
| No cache | 18.8, 19.5, 16.6 | 36.5 |
| Recorded cache | 19.3, 18.8, 19.6 | 39.3 |

No gain: start-up is not bound by JIT translation, and the cache would add 36 MB to every first download.

## Consequences

- Upstream's optimizing cache pipeline was not tried; it targets in-game speed, not start-up.

## Source

JIT cache experiment, 2026-12-19, in [results](../results.md).
