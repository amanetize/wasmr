# 10. Bricolage Grotesque, self-hosted, weight axis only

Date: 2026-12-19. Status: in force.

## Context

The first build used the system font and had no typographic voice ([UI audit 001](../audits/001-ui.md), finding 11). A serif-and-sans pair followed, then the Living room direction needed a type that reads at TV-screen scale.

## Decision

Bricolage Grotesque for all text, heavy for titles, regular and semibold for UI. Self-hosted, using the weight-only variable file (44 KB instead of 132 KB).

## Options considered

Two rounds of samples ([mockups](../design/mockups/)): Archivo, Red Hat Display, Bricolage Grotesque and IBM Plex Sans, then Selawik, Nunito, Saira and Barlow. Bricolage Grotesque was picked from the rendered samples; one family for everything keeps the console-menu feel.

## Consequences

- No third-party font requests. SIL OFL 1.1 applies ([credits](../credits-and-licences.md)).

## Source

[Frontend audit 003](../audits/003-frontend.md), F5 and F10; [design](../design.md).
