# Design

The site's visual direction and the reason for each choice. The UI follows this file; `web/src/styles.css` points here. How each choice was made, and what it replaced, is in [decisions](decisions/README.md).

## Identity

- **Product:** a site where real Windows PC games play in the browser, with nothing to install.
- **Direction: Living room.** The site feels like a console home screen. The selected game's official key art fills the background, a row of box-art tiles sits along the bottom, and a focus ring marks the selected tile. It works with the keyboard and is ready for a controller. Reason: the games' own art is the strongest asset, and a home-screen layout puts it first ([decision 09](decisions/09-visual-direction.md)). Picked from four mocked directions in [design/mockups](design/mockups/).
- **Brand mark:** a stepped "W" logo beside the wordmark "wasmr" in the display typeface. Reason: drawn from rectangles, it stays sharp from a 16 px favicon to the header.

## Theme

- **Dark, fixed.** Reason: as on a TV home screen, the key art is the light source and the interface sits on top of it.

## Colour

- **One accent per game.** The Play button, focus ring, active tab underline and progress bars take the selected game's accent from its profile. Everything else is greyscale. Reason: one site colour clashed with some art; a per-game accent ties the controls to the art behind them ([decision 11](decisions/11-accent-per-game.md)).
- Each accent keeps white text at 4.5:1 or better, checked by a unit test over every profile. Accents: SuperTuxKart `#b8501a`, Max Payne `#b3262b`, Half-Life: Uplink `#b35900`, Caesar III `#7a5a12`.

## Typography

- **Bricolage Grotesque** for everything: heavy for titles, regular and semibold for UI. Self-hosted, weight axis only (41 KB for the Latin file). Reason: one family keeps the console-menu feel; picked from two rounds of rendered samples in [design/mockups](design/mockups/) ([decision 10](decisions/10-typeface.md)).

## Imagery

- **Key art** behind the selected game: wide promotional art from the publisher, or for SuperTuxKart a screenshot of its track, credited on the game page. Images are never served wider than their source.
- **Logo**: a stepped "W" in white with a green tick, drawn as rectangles (`web/public/logo.svg`). The white part follows the text colour in the header and turns black on light backgrounds; the favicon switches with the browser's theme. The PNG icons put it on the site's dark background so they read on any tab colour (`scripts/make-icons.py`).
- **Box art** for the tiles: official retail box scans, or for SuperTuxKart a box made from its logo, credited.
- Credits and licences for every image are in [credits and licences](credits-and-licences.md).

## Dials

`ENERGY 3 / RHYTHM 1 / MOTION 2`

- ENERGY 3: full-bleed art and big titles, like turning on a console.
- RHYTHM 1: one consistent home-screen layout. The game page and Storage page reuse the same frame.
- MOTION 2: the background crossfades when the selection changes, and focus moves with a short scale transition. Nothing loops. All motion stops under reduced-motion settings.

## The shelf

Four games in one row, ordered best first by each profile's `order`: SuperTuxKart, Max Payne, Half-Life: Uplink, Caesar III. One tile size. Filters: All and Installed, with an empty state for Installed ([decision 17](decisions/17-catalogue.md)).

## Library features

Researched against Steam, the Xbox app and browser game portals ([research](research.md), "Library features").

- **Each game's page shows:**
  1. Storage: game files, saves and settings, the shared Windows runtime, and the space the browser allows.
  2. Play time and last played, counted only while the game runs (not paused or hidden), stored only in this browser.
  3. Check files and updates: verify the download against its checksum, download anything broken again, and show "Update available" when a newer package exists.
  4. Requirements and controls: the game's needs against this computer, the full controls list, and controller support with remapping.
- **Removing: pick what to remove** in a Manage panel, with checkboxes for game files, saves and settings, and the shared Windows runtime. It shows the space freed before confirming, and warns that every game needs the runtime.
- **Storage page:** every game's size, the total used and the space left, and removal of several games at once. Saves can be exported and restored per game or as a full backup.
