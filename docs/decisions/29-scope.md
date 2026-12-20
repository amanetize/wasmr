# 29. Scope: Windows games run through wasmr's own engine

Date: 2026-12-20. Status: in force.

## Context

There are two ways to put a game in a browser: run the unchanged Windows program in an emulator, or compile the game's own source to WebAssembly (a native port). Native ports run faster, but each one is a separate build of a separate code base, and several open-source games already publish their own browser builds.

## Decision

wasmr runs unchanged Windows PC games through its engine (Boxedwine, Wine and a small Linux). Engine and player changes stay general; anything one game needs goes in its profile. A few sample games ship so a visitor can play at once. Native ports and games that already have official browser builds are out of scope.

## Options considered

- A native SuperTuxKart build: faster and with its modern renderer, but it bypasses the engine the project exists to show.
- Luanti, ClassiCube, Warzone 2100 and 0 A.D. through their own browser builds: those builds already exist elsewhere, so hosting them shows nothing about wasmr.

## Consequences

- Speed is bounded by emulation ([results](../results.md)), so the samples are chosen and tuned to run well under it ([17](17-catalogue.md), [26](26-streaming-buffers.md)).
- Fixes to the engine path, such as [26](26-streaming-buffers.md), help every game.

## Source

[Decision 17](17-catalogue.md); [decision 01](01-upstream-engine.md).
