# 11. One accent colour per game, white text at 4.5:1

Date: 2026-12-19. Status: in force.

## Context

The Living room look puts each game's art behind the interface. A single site accent clashed with some art.

## Decision

The Play button, focus ring, active tab underline and progress bars take the selected game's accent from its profile. Everything else is greyscale. Each accent must keep white text at 4.5:1 or better.

## Consequences

- SuperTuxKart's first accent `#d9661c` failed at 3.58:1; it became `#b8501a` (5.00:1), and a unit test now checks every profile's accent ([audit 005](../audits/005-site-pages.md) F13, [audit 006](../audits/006-player.md) follow-up).

## Source

[Design](../design.md); [delivery check 002](../audits/002-ui-delivery-check.md), contrast row.
