# 07. Guard the engine page with a script added at staging

Date: 2026-12-19. Status: in force.

## Context

The upstream shell takes every setting from its own URL and starts automatically. A crafted link could inject markup into the page (C1, medium) or run another program against a game's saves (C2, low) ([security audit 001](../audits/security-001.md)).

## Decision

`web/public/engine/guard.js` is added by `scripts/stage-site.sh` as the engine page's first script. It stops the page unless it is framed by `/play`, keeps only the settings `/play` sends, checks each against a strict pattern, and stops on a malformed or repeated setting. The engine files are unchanged.

## Options considered

- Patch `boxedwine-shell.js`: rejected to keep the engine unmodified ([01](01-upstream-engine.md)).
- Rely on the CSP alone: it blocked scripts in the C1 test but not markup or a redirect.

## Consequences

- Every new launch setting in a profile must pass the guard. A unit test runs `guard.js` against every profile (`src/guard.test.ts`, `src/profiles-guard.test.ts`), added after SuperTuxKart and Max Payne brought new settings ([audit 006](../audits/006-player.md) P8, [security audit 002](../audits/security-002.md) C22, C29).

## Source

[Security audit 001](../audits/security-001.md), fixes table.
