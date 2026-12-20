# 06. Commit the built engine with checksums instead of rebuilding it in CI

Date: 2026-12-19. Status: in force.

## Context

The engine build is about 5 MB and takes 61 s with a full Emscripten toolchain (Phase 1, clean build). The engine commit is pinned ([01](01-upstream-engine.md)).

## Decision

Commit the build output in `engine/jit/` with `BUILD.txt` (commit, variant, Emscripten version) and `SHA256SUMS`. `scripts/update-engine.sh` writes both; `scripts/check-deploy.mjs` checks the checksums on every deploy.

## Options considered

- Rebuild in CI: reproducible by construction, but adds the toolchain to every run for an output that only changes when the pin changes.

## Consequences

- Provenance rests on the recorded commit and checksums. A clean build of `c2136e3a` on the test machine was byte-identical; a build on another machine has not been compared ([security audit 001](../audits/security-001.md), C5).

## Source

[Audit 004](../audits/004-backend.md), decisions; `engine/jit/README.md`.
