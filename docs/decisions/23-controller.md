# 23. Controller through the Gamepad API, mapped to keys per game

Date: 2026-12-19. Status: in force.

## Context

Upstream Boxedwine has no gamepad support. Synthetic key events reach games: an automated Enter on Max Payne's launcher worked (Phase 5).

## Decision

The player reads the browser Gamepad API and presses the game's own keys and mouse buttons. Each profile has a default layout; players can remap it on the game page, and the mapping is saved in the browser. The right stick can drive the engine's relative mouse.

## Consequences

- Tested only with a simulated controller so far, not a physical one ([results](../results.md), still to measure).
- When two controls press the same key, it stays down until both are released ([audit 006](../audits/006-player.md), P2).

## Source

`web/src/gamepad.ts`; profiles' `gamepad` fields; [plan](../plan.md).
