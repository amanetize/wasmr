# 22. Desktop Chromium browsers first

Date: 2026-12-19. Status: in force.

## Context

The engine needs WebAssembly exception handling, WebGL 2, `SharedArrayBuffer` under cross-origin isolation, and AudioWorklet. The games need a keyboard and mouse and about 8 GB of RAM.

## Decision

Support desktop Chrome, Brave and Edge. Firefox, Safari, phones and tablets are out of scope for now. The device check marks phones as not supported and says why.

## Consequences

- Browser tests run in installed Google Chrome. Manual runs use Chrome and Brave.

## Source

[Plan](../plan.md), "Later, not in scope".
