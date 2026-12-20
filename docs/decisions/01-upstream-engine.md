# 01. Use upstream Boxedwine unmodified, built with Emscripten 5.0.7

Date: 2026-12-19. Status: in force.

## Context

The project needs an x86 emulator with Wine that runs in a browser. Boxedwine already has a browser build with a WebAssembly JIT and Direct3D up to 9.0c on its development branch. The latest tagged release, 26R1, has no browser JIT. The engine build and its Wine filesystem have to match.

## Decision

Build Boxedwine at commit `c2136e3aa99d24b936f889d1afaa554b1453f2c5` (2026-12-17, `26R1.0-1095-gc2136e3a`), `jit` variant, with no source changes, using Emscripten 5.0.7, the version upstream's own browser tests pin. Pair it with the Wine 11 filesystem, revision 66 (`TinyCore15Wine11.0.zip`). Everything wasmr adds sits around the engine, never inside it.

## Options considered

- 26R1 release: stable, but no browser JIT. Kept as the fallback if master failed to build or run.
- Patching the engine for features such as the guard or piece loading: rejected, see [07](07-engine-guard.md) and [03](03-pieces.md). A patched engine would have to be rebased on every upstream update.
- `multiThreadedJit`: built for comparison in Phase 1. Every Phase 2 test used `jit`, which reached gameplay, so the comparison was not pursued.

## Consequences

- Upstream fixes can be taken by rebuilding at a newer commit and running `scripts/update-engine.sh`.
- Features upstream lacks (fullscreen button, controller, pause) are built in the player page instead.
- The engine page needs a guard script added at staging, because the upstream shell accepts its whole configuration from the URL.

## Source

[Research](../research.md); Phase 0 and Phase 1 records in [results](../results.md); `engine/jit/BUILD.txt`.
