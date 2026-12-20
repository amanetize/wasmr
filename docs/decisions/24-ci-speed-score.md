# 24. A fixed processor score in browser tests

Date: 2026-12-19. Status: in force.

## Context

The device check runs a short benchmark; a score of 1.0 equals an Apple M4 Pro in Chrome. Shared CI runners can score below a game's requirement, which would fail the speed check in browser tests.

## Decision

Playwright seeds `wasmr.cpuScore` with a score of 1 in local storage (`web/playwright.config.ts`), so tests exercise the game flow, not the runner's speed.

## Consequences

- The benchmark itself is covered by unit tests, not by the browser suite.
- The per-game thresholds (0.4 to 0.6) have one data point, the reference machine; a slower machine has not been measured ([results](../results.md)).

## Source

Commit `c644d8c`; `web/playwright.config.ts`.
