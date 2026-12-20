# 22. Desktop Chromium browsers first

Date: 2026-12-19. Status: in force.

## Context

The engine needs WebAssembly exception handling, WebGL 2, `SharedArrayBuffer` under cross-origin isolation, and AudioWorklet. The games need a keyboard and mouse and at least 4 GB of RAM (each profile's `requirements.memoryGB`).

## Decision

Support desktop Chrome, Brave and Edge. Firefox, Safari, phones and tablets are out of scope for now. The device check marks phones as not supported and says why.

## Consequences

- Browser tests run in installed Google Chrome on Linux, and in Chrome and Edge on a Windows runner. Manual runs use Chrome and Brave.

## Source

[Plan](../plan.md), "Later, not in scope".
