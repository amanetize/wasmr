# 13. Prompt to reload on a new version; never swap code under a running game

Date: 2026-12-19. Status: in force.

## Context

The service worker called `skipWaiting`, which could swap code under an open page with no notice ([frontend audit 003](../audits/003-frontend.md), F7).

## Decision

A new service worker waits. The library, game and Storage pages show "A new version of wasmr is available · Reload". The play page never interrupts a running game. Before a game starts, the player lets the newest worker take over, unless another tab is playing.

## Options considered

- Silent update on next load: simpler, but an old engine could keep running for days.

## Consequences

- Engine files live in a cache named after their content hash, so any engine change replaces them ([security audit 001](../audits/security-001.md), C3).

## Source

[Frontend audit 003](../audits/003-frontend.md), F7 and F8; [audit 006](../audits/006-player.md), P17.
