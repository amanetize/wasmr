# wasmr design direction

The owner's answers (2026-12-19), formatted by the agent. Change them here; the UI follows this file.

## Identity

- **Product:** a personal site where classic Windows PC games play in the browser, with nothing to install.
- **Direction (second round, 2026-12-19): Living room.** It should feel like a console home screen: the selected game's official key art fills the background, a row of box-art tiles sits along the bottom, and a clear focus ring marks the selected tile. It works with the keyboard now and is ready for a controller later. Chosen from four mocked directions (`records/theme-mockups/`), replacing the earlier "game-box shelf".
- **Brand mark:** the wordmark "wasmr" only, set in the display typeface. No icon until the owner supplies one.

## Theme

- **Dark**, fixed. Reason: as on a TV home screen, the key art is the light source and the interface sits on top of it.

## Colour

- **Tinted per game** (the owner's choice). The Play button, focus ring, active nav underline and progress bars take the selected game's colour (Max Payne red, NFS blue, Half-Life orange). Everything else is greyscale. Each game's colour must keep white text at 4.5:1 or better.

## Typography

- **Bricolage Grotesque** for everything (the owner's choice, picked from two rounds of samples in `records/theme-mockups/`). Heavy weight for titles, regular and semibold for UI. Self-hosted; no third-party font requests.

## Imagery

- **Official key art** (wide promotional wallpapers from the publishers) behind the selected game, credited. Needs to be sharp at 1920 px wide.
- **Official retail box art** for the tiles, credited.

## Dials

`Dial: ENERGY 3 / RHYTHM 1 / MOTION 2`

- ENERGY 3: full-bleed art, big titles: it should feel like turning on a console.
- RHYTHM 1: one consistent home-screen layout. The game page and Storage page reuse the same frame.
- MOTION 2: the background crossfades when the selection changes, and focus moves with a short scale transition. Nothing loops. All motion stops under reduced-motion settings.

## Library features (the owner's choices, 2026-12-19)

Research: `records/research-library-features.md`.

- **Each game's page shows all four:**
  1. Storage breakdown: game files, saves and settings, the shared Windows runtime, and the space the browser allows.
  2. Play time and last played, counted only while the game runs (not paused or hidden), stored only in this browser.
  3. Check files and updates: verify the download against its checksum, re-download anything broken, and show "Update available" when a newer package exists.
  4. Requirements and controls: this game's needs against this computer, the full controls list, and controller support status.
- **Removing: pick what to remove** (a "Manage" panel). Checkboxes for game files, saves and settings, and the shared Windows runtime. It shows the space freed before confirming. The runtime box warns that every game needs it.
- **Storage is managed both per game and on a library-wide Storage page.** That page lists every game's size, the total used and the space left, and removes several games at once.
- **Shelf order: richest game first, simplest last** (each profile's `order`; owner's choice, 2026-12-20), with "Coming soon" games at the end and filters for All and Installed.
