# 12. AVIF with WebP fallback at responsive widths

Date: 2026-12-19. Status: in force.

## Context

Lighthouse mobile measured the Half-Life key art at 677 KB with 620 KB wasted on a phone, and box art at 250 to 340 KB for tiles shown about 150 to 184 px wide ([frontend audit 003](../audits/003-frontend.md), F2, F3).

## Decision

`scripts/build-images.sh` makes AVIF and WebP from `web/art-src/` at 960, 1600 and 2560 px (key art) and 240, 480 and 720 px (box art), never wider than the source. Pages use `<picture>` with `sizes`.

## Options considered

Not recorded beyond the audit finding.

## Consequences

- Library performance score went from 52 to 100 on Lighthouse mobile (2026-12-19, before the four-game library). Widths above the source were dropped on 2026-12-20 ([audit 005](../audits/005-site-pages.md), F19).

## Source

[Frontend audit 003](../audits/003-frontend.md).
