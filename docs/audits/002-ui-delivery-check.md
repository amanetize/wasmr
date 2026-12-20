# Delivery gate: Living room redesign

Date: 2026-12-19. Direction: the design document, now [docs/design.md](../design.md) (Living room, Bricolage Grotesque, colour per game, official key art). Checked against the delivery checklist of the [antislop rule set](https://github.com/miqdadbadjuber/anti-slop) (rule codes below are its numbering), in an embedded Chromium test browser (no service worker, no pointer lock) at 1440 × 900 and 375 × 812.

## Fixed during the check

- The key-art credit overlapped the private-window notice: moved above the key hints on the library and hidden on the game page, where the Credits panel lists it.
- A two-line title pushed the tiles and hints below the fold at 900 px: tightened vertical spacing; tile heights now scale with the viewport.
- The loader had grey step text over bright orange art: the loader backdrop is now darkened evenly.
- The "Library" tab was not marked current on game pages: fixed.
- The wordmark tap target was 35 px: now 44 px.

## Hard gate

| Rule | Result | Evidence |
| --- | --- | --- |
| R-02 em dash | PASS | grep over HTML and TS: none |
| R-03 mobile | PASS | 375 px: no horizontal overflow on library or Storage; tap targets 44 px or more (the skip link is off-screen until focused) |
| R-17/18/36/38 claims | PASS | No stats, testimonials or claims; sizes and play time are measured |
| R-23 assets | PASS | Wordmark only ([visual direction](../decisions/09-visual-direction.md)); key art and box art are official and credited (the Need for Speed key art, since removed, was filed under "fan art" on LaunchBox) |
| R-24/26 navigation and controls | PASS | Library/Installed filter the rail; Storage and Details links go to real pages; Play opens the game |
| R-25 contrast | PASS | Muted on background 8.83, white on accents 4.83–6.5, kbd 18.3, notice 12.8; loader text now on an even dark layer |
| R-27 states | PASS | Installed filter empty state, loading/error states on the play screen, "Measuring…" on Storage |
| R-32 keyboard | PASS | Tile rail is a focusable listbox: ←/→, Home/End, Enter plays, I opens details; visible focus ring (white) is distinct from the selection ring (accent) |
| R-35 run and click-through | PASS | Library loads; → moves the selection, the backdrop crossfades, the accent changes (to the next game's colour); game page, Storage page and loader render; the only console error is the known service-worker refusal in this browser |
| R-39 semantics | PASS | `lang`, unique titles, landmarks, one h1 per page, aria-labels on icon buttons, reduced-motion respected |
| R-40 performance | PASS | The first key art is an `<img>` in the HTML with `fetchpriority="high"` and width and height set; tiles are sized and lazy |

## Purpose gate and liveliness

- Glass: none. Shadows: none. Glow: none. Uppercase labels: none.
- One accent per game, used on Play, the selection ring, the active tab and progress only.
- Dials ENERGY 3 / RHYTHM 1 / MOTION 2 hold: full-bleed art, one home layout reused, a crossfade and tile resize as the only motion.
- Focal point per screen: the selected game's title over its key art.

## Not verified here

Real Chrome/Brave with a service worker (stored games, Check files, Remove); fullscreen and mouse capture in the new play bar.
