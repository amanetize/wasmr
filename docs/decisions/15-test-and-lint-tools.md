# 15. Vitest, Playwright in installed Chrome, Biome

Date: 2026-12-19. Status: in force.

## Context

Only `tsc` ran; there were no tests or linting ([frontend audit 003](../audits/003-frontend.md), F9).

## Decision

Vitest for unit tests, Playwright in installed Google Chrome for browser tests, Biome for lint and format. `npm run check` runs lint, types and unit tests; `npm run e2e` runs the browser tests.

## Options considered

Not recorded beyond the audit finding.

## Consequences

- Browser tests need the real game files and a browser, so they run in CI: in Chrome on Linux, and the page, start, save and controller tests in Chrome and Edge on Windows. Counts are in [results](../results.md).

## Source

[Frontend audit 003](../audits/003-frontend.md).
