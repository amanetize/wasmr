# 09. Living room visual direction, dark theme

Date: 2026-12-19, brand mark changed 2026-12-20. Status: in force. Supersedes the first build's look and the game-box shelf.

## Context

The first build had no design direction and came out as a generic dark game-store look: navy-black, a blue accent, glass panels and glows ([UI audit 001](../audits/001-ui.md)). A first fix moved to a game-box shelf with a serif, which still read as a store.

## Decision

"Living room": the site feels like a console home screen. The selected game's official key art fills the background, box-art tiles sit in a row along the bottom, and a focus ring marks the selected tile. The theme is dark and fixed, because the key art is the light source. The brand mark is a stepped "W" logo beside the wordmark "wasmr" (`web/public/logo.svg`), added on 2026-12-20; before that it was the wordmark alone.

## Options considered

Four directions were mocked ([mockups](../design/mockups/)): a collection, Living room, cover story and beige box. Living room was chosen because it puts the games' own art first and works with the keyboard now and a controller later.

## Consequences

- The design depends on sharp, wide key art for every game, which is why games with weak art were a problem for the catalogue ([17](17-catalogue.md)).
- No light theme to maintain.

## Source

[UI audit 001](../audits/001-ui.md); [delivery check 002](../audits/002-ui-delivery-check.md); [design](../design.md).
