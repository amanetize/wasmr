# Audit 005: site pages (UI, frontend, copy, comments)

Date: 2026-12-20. Code: `main` at `545a019` (library cut to four games: SuperTuxKart, Max Payne demo, Half-Life: Uplink, Caesar III demo).

## Scope

Files covered (the "site pages" group). Four fix areas own disjoint files: site pages (this audit), player fix (audit 006: play page and engine glue), backend fix (audit 007: storage, packages, catalog, profiles and hosting) and docs fix (audit 008: repository docs and records). Findings outside this group name the area that owns them.

- Pages: `web/index.html`, `game.html`, `storage.html`, `about.html`, `404.html`, `web/public/offline.html`, `manifest.webmanifest`, `favicon.svg`, `og-image.jpg`, `img/**`, `web/art-src/**`
- Styles: `web/src/styles.css`, `showcase.css`
- Scripts: `library.ts`, `game.ts`, `storage-page.ts`, `about.ts`, `ui.ts`, `feature.ts`, `images.ts`, `format.ts`, `device.ts`, `bench.worker.ts`, `stats.ts`, `local.ts` and their tests
- Tools: `scripts/build-images.sh`, `scripts/make-og-image.mjs`

Surfaces reviewed for the first time: save export and import, controller remapping panel, About page, Storage page backup and restore, `showcase.css`, the four-game shelf, the SuperTuxKart art, and "Coming soon" leftovers after the cut.

Baseline: audits 001 to 004 are closed. Their fixed items are not repeated here. The two items 001 left open (favicon and app icons) are mentioned once, in UI22.

Done criteria: every file in scope read in full; each finding has file:line evidence, a priority and a concrete fix; measurements state what ran and what could not run; comments listed line by line with a replacement or "delete".

Priority: HIGH = breaks access, honesty, licence terms or a core task; MEDIUM = visible quality or accessibility gap with a workaround; LOW = polish or hygiene.

## Method

Rule sets applied: the public [antislop rule set](https://github.com/miqdadbadjuber/anti-slop) (core, UI, mobile layout, accessibility with its contrast script, copywriting and code comments) and a five-part UI health score (accessibility, performance, theming, responsive layout, implementation), each scored 0 to 4. Direction checked against `DESIGN.md` (Living room, Bricolage Grotesque, colour per game, dials ENERGY 3 / RHYTHM 1 / MOTION 2).

## Measurements

| Check | Result |
| --- | --- |
| Build (`npm ci --ignore-scripts && npm run build` on a copy) | Pass. `tsc` clean, Vite build 159 ms |
| Unit tests (`vitest run`) | 31 of 31 pass, 7 files |
| Lint (`biome check src index.html`) | Clean, 32 files |
| JS per page, gzip (entry plus shared chunks) | Library 13.9 KB, Game 19.7 KB, Storage 15.8 KB, About 4.4 KB. Plus `sentry-lite` 31.0 KB gzip (90 KB raw) fetched at idle on every page when `VITE_SENTRY_DSN` is set, which it is in production |
| CSS, gzip | 5.2 KB shared (includes play page rules) + 0.3 KB library |
| HTML, gzip | index 1.7 KB, game 2.4 KB, storage 2.0 KB, about 2.1 KB |
| Font | 41.2 KB (Latin woff2). Latin-ext 18.7 KB and Vietnamese 8.5 KB load only when those glyphs appear |
| Images, library first visit, 1440 × 900 at 1x | About 143 KB: Half-Life key art 1600 AVIF 89.7 KB (replaced at once, see F14), SuperTuxKart key art 10.4 KB, four tiles at 240 px 42.7 KB |
| Images, library first visit, 1440 × 900 at 2x | About 335 KB: Half-Life 2560 AVIF 198 KB (wasted), SuperTuxKart 2560 16.8 KB, tiles at 480 px 120.8 KB |
| Images, game page | Key art only: SuperTuxKart 10.4 KB, Max Payne 91.6 KB, Half-Life 89.7 KB, Caesar III 77.6 KB (1600 AVIF) |
| Art sources | Key art: Half-Life and Max Payne 2560 × 826; SuperTuxKart and Caesar III 1600 × 740. Box art: Half-Life 661 × 800, Max Payne 660 × 800, others 800 × 1142 |
| Contrast (formula script) | White on accents: Max Payne 6.50, Caesar III 6.37, Half-Life 4.83, **SuperTuxKart 3.58 (fail)**, default blue 5.52. Accent as ring on `#08090b`: Caesar III 3.13, Half-Life 4.12, SuperTuxKart 5.57. Dimmed tiles (opacity 0.72): muted 4.96, green 6.14, red 4.82. Notice 12.76 |
| Scripted counts | Em dashes 0. En dash 1 (`format.ts:9`, an empty-value glyph, fine). Uppercase tracked labels 1 (`showcase.css:15-16`). `innerHTML` 0 in site code (1 in `make-og-image.mjs`, a local tool). `console.*` 0 in site code. Removed-game names: 4 (stale `og:image:alt`). `comingSoon` references: 10 in scope, more outside |
| Lighthouse, axe, screenshots | **Not run.** Chrome for Testing and the Playwright browsers could not be downloaded through the audit machine's network, and the distro `chromium` package is a snap stub. Layout and accessibility findings below come from code reading; the ones that depend on rendering say "not rendered" |

### Health score (code-level)

| # | Dimension | Score | Key finding |
| --- | --- | --- | --- |
| 1 | Accessibility | 2 | Default game's Play button fails contrast (F13); controller remap traps keyboard users (F15) |
| 2 | Performance | 3 | Library preloads the wrong key art (F14); upscaled art (F19) |
| 3 | Theming | 2 | Leftover blue accent off the game pages, hard-coded colours, radius drift (UI23, UI24) |
| 4 | Responsive | 3 | Breakpoints exist; Storage action row has no wrap rule (F24, not rendered) |
| 5 | Implementation integrity | 2 | Stale copy and leftovers from the old library (W2, W3, F20); licence gap for SuperTuxKart (W1) |
| | **Total** | **12/20** | Acceptable: solid system, but the four-game cut left loose ends |

## Findings: UI

### UI19 MEDIUM. Featured and Library group labels on a four-game shelf

- Evidence: `showcase.css:3-22` (vertical text, `text-transform: uppercase`, `letter-spacing: 0.08em`); `library.ts:41-44, 78-84`; profiles mark three games `featured`, Caesar III not.
- Why: the rail now reads "FEATURED" (3 tiles) then "LIBRARY" (1 tile). The second label repeats the "Library" tab, so it looks like a filter, and Caesar III looks demoted rather than ranked fourth. The labels bring back the uppercase tracked label that audit 001 (#8) removed (R-06). The order already says best first; the grouping adds nothing.
- Fix: drop the grouping. Delete `showcase.css` and its import (`library.ts:2`), `groupLabel` and the `grouped` branch (`library.ts:41-44, 78-84`), and the `featured` sort key. Keep one tile size. Fix area: backend fix (audit 007): remove `featured` from `catalog.ts:45` and the profiles. The e2e test "featured games come first, under their own label" (`e2e/smoke.spec.ts:27`) must go with it.

### UI20 MEDIUM. SuperTuxKart key art is soft, and its subject hides under the text

- Evidence: `art-src/keyart/supertuxkart.jpg` is a 1600 × 740 in-game screenshot with visible blur and rain streaks; the 2560 variant is an upscale (16.8 KB AVIF). Profile `keyart.position` is `40% 30%`. At 1440 × 900 the lighthouse lands about 320 px from the left edge, under the 0.96 to 0.8 dark gradient (`styles.css:52-57`) and the hero title. The box art (`art-src/boxart/supertuxkart.jpg`) is the same scene with the logo on top, so tile and backdrop show one picture twice.
- Why: SuperTuxKart is the first and default game, so this is the first screen every visitor sees. DESIGN.md asks for art that is sharp at 1920 px and is the light source; here the focal point is buried and the image is soft.
- Fix: use a sharper official SuperTuxKart screenshot or wallpaper at 2560 px or more (the project publishes them under CC BY-SA), with the subject on the right third; set `keyart.position` so the subject stays right of 55%. Make the box art a different shot (a kart close-up) so tile and backdrop differ. Credit the new files with licence version (see W1).

### UI21 MEDIUM. Caesar III key art has the logo baked in, and it is fan art

- Evidence: `art-src/keyart/caesar3.jpg` carries a large "CAESAR III" logo across the centre; credit in the profile: "Background: background art, filed there as fan art (via LaunchBox Games Database)".
- Why: the hero already sets "Caesar III" as an 800-weight title; the baked logo sits behind the same text column, so the title appears twice and the two collide. DESIGN.md calls for official key art; this is not.
- Fix: replace with logo-free official art (a publisher wallpaper or an in-game city screenshot from the demo, captured on wasmr), subject on the right. Until then, set `keyart.position` to push the logo right (for example `85% 50%`). Fix area: backend fix (audit 007) for the profile credit.

### UI22 MEDIUM. 404 and offline pages sit outside the design system

- Evidence: `404.html:10-17` and `offline.html:10-17` use the system font, a `#1f66c9` blue button (the removed Need for Speed colour) and show `favicon.svg` at 64 px. `favicon.svg` is still the blue-to-purple gradient TV icon that audit 001 left open (R-01, R-23); `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and `apple-touch-icon.png` share it.
- Why: these are the only pages where the icon is the main visual, and they look like a different product. The gradient icon is the one remaining generic default asset on the site.
- Fix: on both pages drop the icon, set the wordmark "wasmr" as text (800 weight, the system stack is fine offline), use `#f4f5f7` text on `#08090b` and a white button with dark text (or `--accent`-free outline). Replace the favicon and app icons with a wordmark-derived mark (a "w" in Bricolage 800 on `#08090b`), or keep them only until a logo is supplied and note that in DESIGN.md.

### UI23 LOW. Blue accent on pages without a game, and mismatched theme colours

- Evidence: `styles.css:22` sets `--accent: #1f66c9`; only `feature.ts:18` changes it, so Storage and About keep the old Need for Speed blue on the active tab underline, usage bar, row checkboxes and the Reload button. `manifest.webmanifest:7-8` uses `#0b0e13`; the pages use `#08090b`.
- Why: DESIGN.md ties colour to the selected game; a colour from a game that no longer exists has no meaning.
- Fix: on Storage and About set `--accent` from the last selected game (`localStorage["wasmr.selected"]` looked up in `GAMES`), falling back to the first game's accent. Set manifest `background_color` and `theme_color` to `#08090b`.

### UI24 LOW. Token drift: radii and colours

- Evidence: header comment `styles.css:7` says two radii (8 px, 10 px); the CSS also uses 14 px (`.detail`, `.device-panel`, `.table-wrap`, `.update-prompt`, `.message-card`), 6 px (`kbd`) and 4 px (`.bar`). Hard-coded colours: `#dfe2e8` (lines 94, 195, 283), `rgba(18,20,24,0.94)` (180, 202), `#b3261e`/`#c9342b` (171-172), notice colours (80).
- Why: the stated system and the code disagree, so the next change has no rule to follow (R-11, R-31).
- Fix: add `--r-panel: 14px`, `--text-soft: #dfe2e8`, `--surface-panel: rgba(18,20,24,0.94)`, `--danger: #b3261e`; use them; state three radii in the header (see K1).

### UI25 LOW. Link-preview image crops the box titles

- Evidence: `og-image.jpg` (from `make-og-image.mjs:24-34`): the Half-Life box reads "HALF-L", Max Payne "MAX P"; Caesar III is absent; the lighthouse behind is barely visible.
- Why: cut-off box titles were the original audit 001 complaint (#3); the preview is the first thing people see when the link is shared.
- Fix: in `make-og-image.mjs` spread the boxes (for example x = 660, 820, 980 with smaller rotation) so each title shows, or show three tiles flat in a row. Re-render after W3's wording is settled.

## Findings: frontend, performance, accessibility

### F13 HIGH. SuperTuxKart's Play button fails contrast

- Evidence: profile `supertuxkart.json` accent `#d9661c`; `.btn-play` is white text on `--accent` (`styles.css:97-99`). White on `#d9661c` is 3.58:1. The Play label is 17.6 px bold, below the 18.66 px bold "large text" line, so 4.5:1 applies. The same pair appears on the Reload prompt and the play page's Fullscreen button.
- Why: the default game's main call to action fails WCAG AA (R-25), against DESIGN.md's own rule that every accent keeps white text at 4.5:1.
- Fix (backend fix (audit 007), profile): `#b8501a` gives 5.00:1 with white and 3.98:1 as a ring on the background. Add a unit test that every profile accent meets 4.5:1 with `#ffffff`, so the rule is enforced. Caesar III's `#7a5a12` passes as a button but is 3.13:1 as the selection ring: acceptable, but the closest to failing.

### F14 HIGH. Library loads Half-Life's key art first, then swaps to SuperTuxKart

- Evidence: `index.html:29-33` hard-codes the Half-Life `<picture>` with `fetchpriority="high"`; `library.ts:47` selects `ordered()[0]`, now SuperTuxKart (`order: 1`). Audit 003 accepted the static Half-Life image (F6) because Half-Life was first; that no longer holds.
- Why: every first visit downloads 90 KB (1x) to 198 KB (2x) of art that is never shown, the LCP element is replaced, and the backdrop visibly crossfades from Half-Life to SuperTuxKart on load.
- Fix: point the static `<picture>` at SuperTuxKart (`data-game="supertuxkart"`, its srcsets, `width="1600" height="740"`, `object-position: 40% 30%`, or the new position from UI20). Better, add a five-line inline script before the backdrop that reads `wasmr.selected` and writes the matching srcset, so returning visitors also get their own game first.

### F15 HIGH. Controller remapping traps keyboard users

- Evidence: `game.ts:290-306` listens to every `keydown` in the capture phase while a button is being remapped, calls `preventDefault` and binds the key. `Tab`, `Enter` and `Escape` are all bindable (`gamepad.ts` KEYS). `renderPad` (`game.ts:258-287`) rebuilds the table, so the focused "Change" button is destroyed and focus drops to `<body>`. The prompt "Press a key…" sits in a plain table cell with no live region.
- Why: after pressing Change, a keyboard user cannot reach Cancel, Left click, Right click or Nothing: the next Tab is bound to the controller button instead of moving focus. Screen reader users hear nothing. Fails R-32.
- Fix: in the capture handler let `Tab` and `Shift+Tab` through, and treat `Escape` as cancel (offer "Esc" as an explicit choice button next to Left click, for games that need it). After `renderPad`, focus the row's Cancel button. Write the prompt to `#pad-status` (already `role="status"`): "Press a key for the A button, or Escape to cancel."

### F16 HIGH. Files from removed games are invisible and cannot be removed

- Evidence: `storage-page.ts:38-41` lists only games in `GAMES`; `storageSummary` (`storage.ts`) measures only current packages and save databases; `packages.ts` never prunes package URLs that left the catalogue, and `sw.template.js:40-43` deletes only old cache names. The usage line (`storage-page.ts:26-29`) adds up known games only.
- Why: anyone who installed one of the eight removed games keeps up to a few hundred MB (plus saves) in this browser, not shown in "wasmr is using…", with no Remove button. The only way out is clearing site data by hand. The privacy text on About promises they can "see and remove" everything on the Storage page.
- Fix: backend fix (audit 007) adds `orphanedFiles()` (cache entries in `GAMES_CACHE`/`PIECES_CACHE` whose path is not a current package, plus save databases not claimed by a current game). The Storage page shows one row, "Games no longer in the library", with the size and a Remove button, and counts it in the usage line.

### F17 MEDIUM. Old game links land on a broken page

- Evidence: `game.ts:38-51`: for an unknown id the page writes "Game not found" and then `throw new Error("unknown game")` to stop the script. `errors.ts:32` reports uncaught errors, and reporting is on in production. `initDeviceStatus` never runs, so the masthead button stays "Checking this computer…" with no click handler.
- Why: links shared before the cut (`/game?game=nfshp2` and the like) now produce an error report on every visit and a dead control (R-26), and the page offers no way to the games that remain.
- Fix: move the page body into a function and `return` instead of throwing; on not found, list the current games as links ("That game is no longer in the library. These are:") and hide the device button. Fix area: player fix (audit 006): the same handling on `/play`.

### F18 MEDIUM. The hero is a live region, and the rail sits outside `<main>`

- Evidence: `index.html:54` `<main id="main" class="hero" aria-live="polite">`, re-rendered on every selection (`library.ts:114-118`); `game.html:130` same. The tile rail (`index.html:56-67`) is outside `<main>`.
- Why: each arrow press announces the whole hero (genre line, title, tagline, Play, Details, install note) on top of the listbox's own option announcement, so screen reader users hear about 40 words per step. The primary control of the page is outside the main landmark.
- Fix: remove `aria-live` from both heroes. Make `<main>` wrap the hero and the rail. Give each tile `aria-describedby` pointing at its state line, so "SuperTuxKart, 95 MB download" is announced from the option itself.

### F19 MEDIUM. Art is upscaled to widths the sources do not have

- Evidence: `scripts/build-images.sh:20-28` resamples every key art to 960, 1600 and 2560 and every box art to 240, 480 and 720, whatever the source width. SuperTuxKart and Caesar III key art are 1600 px wide; Half-Life and Max Payne box art are about 660 px. `images.ts:6-9` advertises all widths in every srcset.
- Why: browsers pick the 2560 file on 1440 px 2x and 1920 px+ screens and get an enlarged, softer copy at extra bytes; DESIGN.md asks for art sharp at 1920 px.
- Fix: in the script, read the source width (`sips -g pixelWidth`) and skip larger targets. Have the script write a small JSON of available widths per image that `images.ts` reads, so srcsets list only real files. Replace the two 1600 px key art sources (UI20, UI21).

### F20 LOW. "Coming soon" state is dead code after the cut

- Evidence: `library.ts:30-50, 93, 109, 143`; `feature.ts:51-63`; `styles.css:305-307`. Outside scope: `catalog.ts:47`, `play.ts:547-551` (player fix (audit 006)), `e2e/smoke.spec.ts:110-123` (a test that now always skips), DESIGN.md "Library features" (docs fix (audit 008)).
- Why: no profile is coming soon, and the stated direction is to ship only games that run well. The branches add reading load and a test that never runs.
- Fix: remove the state everywhere listed, or, if it should stay as a profile option, keep it and give the skipped test a fixture profile so it runs.

### F21 LOW. Check marks rely on `aria-label` on a plain span

- Evidence: `ui.ts:17-22`: `<span class="mark" aria-label="pass">✓</span>`.
- Why: `aria-label` on an element with no role is not reliably announced, so the pass, warn or fail meaning can reduce to a glyph name or to colour.
- Fix: `aria-hidden="true"` on the glyph and a visually hidden "Pass: ", "Warning: ", "Fail: " text before the label.

### F22 LOW. Blocked site data stops the library from rendering

- Evidence: `library.ts:24, 47` read `localStorage` at module top level; `local.ts:6` evaluates `localStorage` as a default parameter outside its `try`.
- Why: when a browser blocks site data (Chrome "Block all cookies"), touching `localStorage` throws, and the library and game pages stop before rendering. Not rendered here.
- Fix: a `safeStorage` helper in `local.ts` with try/catch and a fallback map held for the life of the page; use it in `library.ts`, `stats.ts` and `device.ts`.

### F23 LOW. Restore success message is never seen

- Evidence: `storage-page.ts:145-146` writes "Restored saves for …" and then calls `location.reload()`.
- Fix: call `refresh()` instead of reloading, or keep the message in `sessionStorage` and show it after the reload.

### F24 LOW. Storage action row has no wrap rule

- Evidence: `.table-actions` (`styles.css:201`) is a flex row without `flex-wrap` and has no rule in the 900 px or 480 px breakpoints; it holds "Remove from selected games", the count and two text buttons.
- Why: at 375 px the buttons squeeze into multi-line labels (R-03). Not rendered.
- Fix: `flex-wrap: wrap` on `.table-actions`; at 480 px let `.table-actions-end` take the full width (`margin-left: 0; width: 100%`).

### F25 LOW. Game page canonical points to the home page until scripts run

- Evidence: `game.html:8, 11` set canonical and `og:url` to `/`; `game.ts:55-62` rewrites them.
- Why: crawlers and link unfurlers that skip scripts see every game page as the home page.
- Fix: remove the static canonical and `og:url` from `game.html` and create them in `game.ts`, or generate one static page per game at build time.

### F26 LOW. Error-report SDK nearly triples the JavaScript per page (backend fix (audit 007))

- Evidence: `sentry-lite` chunk 31.0 KB gzip, imported at idle by `errors.ts:34-35` on every page when the DSN is set.
- Why: it does not block first paint, but it is more code than any page's own scripts.
- Fix: load the SDK on the first queued error instead of at idle, or accept the cost and note it in the README.

## Findings: copy

### W1 HIGH. SuperTuxKart's licence terms are missing from About

- Evidence: `about.html:159` says the game files are demos, trials, shareware and freeware "as published by the Boxedwine project"; SuperTuxKart is open source, packaged by wasmr and served from the repository's own release (profile `package.source`). The Licences list (`about.html:164-171`) has no SuperTuxKart entry and no source link for the distributed build. Art credits say "CC BY-SA" with no version or link; the box art is described as "made for wasmr" from a CC BY-SA 3.0 logo, which makes it an adaptation under the same licence.
- Why: distributing a GPL program requires pointing to its source, and CC BY-SA requires the licence and its version. The paragraph also states something untrue about where one game comes from (R-36).
- Fix: reword `about.html:159` to "The game files are freely distributed demos, a standalone mission and shareware, as published by the Boxedwine project, plus SuperTuxKart, an open-source game." Add a Licences item: "SuperTuxKart 1.5: code under the GNU GPL v3, art under Creative Commons licences (mostly CC BY-SA). Source: github.com/supertuxkart/stk-code (tag 1.5) and the stk-assets release. The wasmr package trims it to one track." State "The SuperTuxKart box art on this site is an adaptation released under CC BY-SA 3.0." Owner backend fix (audit 007) for the profile credits (licence version and link).

### W2 MEDIUM. Link previews still name Need for Speed

- Evidence: `og:image:alt` on `index.html:23`, `game.html:17`, `storage.html:17`, `about.html:17`: "…with Half-Life, Max Payne and Need for Speed box art". The image shows Half-Life, Max Payne and SuperTuxKart.
- Fix: "wasmr: PC games in your browser, with Half-Life, Max Payne and SuperTuxKart box art" on all four pages.

### W3 MEDIUM. "Classic" no longer describes the library

- Evidence: `index.html:6-7, 18`, `game.html:7, 22`, `about.html:145`, `manifest.webmanifest:2-3`, `game.html` og title: "Classic PC games in your browser", "classic Windows PC games". The first game is a 2025 racer; the preview card says "Real PC games, in your browser." The manifest adds "instantly" though the first download is 95 to 268 MB.
- Why: the site now shows that real Windows games run in the browser, old or new. Two different taglines and an untrue "instantly" weaken that.
- Fix: one line everywhere: title "wasmr · Real PC games in your browser"; description "Real Windows PC games running in your browser through WebAssembly. Pick a game, press Play; nothing to install." Manifest description the same, without "instantly". About lede: "wasmr plays real Windows PC games in your browser."

### W4 MEDIUM. Controller claim is not backed by a hardware test

- Evidence: `game.ts:237` "works with Xbox, PlayStation and most other controllers". The only test drives a simulated gamepad (`e2e/gamepad.spec.ts:4-16`, `fakePad`); no test with physical hardware is recorded.
- Why: a named-hardware claim needs evidence (R-36, C-5).
- Fix: "Controller: works with standard gamepads in Chrome, Edge and Brave. It presses this game's keys for you; change the buttons below." Restore the brand names after a test with real pads.

### W5 MEDIUM. Credit lines and footers that do not read

- Evidence: Caesar III credit "Background: background art, filed there as fan art (via LaunchBox Games Database)", shown by `about.ts:20` and `game.ts:76`: "filed there" has no referent and "Background: background art" repeats itself. Footers disagree: "Games and box art belong to their publishers" (`game.html:216`, `storage.html:100`) and "belong to their rights holders" (`about.html:176`); SuperTuxKart has no publisher.
- Fix: backend fix (audit 007), profile: "Background: fan art from the LaunchBox Games Database, artist unknown" (and replace the art, UI21). All footers: "Games and art belong to their rights holders."

### W6 LOW. Hero and device copy that overpromises or contradicts

- Evidence: `feature.ts:62` "Installed. Starts in seconds." (Windows boots inside Boxedwine before the game starts); `device.ts:132` phone hint "These games need a keyboard and mouse on a computer" while three of four games list full controller support; `game.ts:222` "a score of 60 or more" and `device.ts:140` "Score 63" with no scale.
- Fix: "Installed. Nothing to download."; "These games need a desktop browser on a computer."; "Score 63 (100 is an Apple M4 Pro)" and "60 or more, where 100 is an Apple M4 Pro".

### W7 LOW. Rail heading repeats itself

- Evidence: `index.html:58-59` with `library.ts:65`: "Games" followed by "4 games".
- Fix: count only the number ("4") when the filter is All, or drop the count.

## Findings: comments

Comments kept as useful (no change): `styles.css:59, 61, 77, 184, 202, 234, 278, 288, 292`; `library.ts:22, 41, 130`; `feature.ts:1-2, 196-199`; `device.ts:1-2, 71, 90, 95-96, 139, 196, 202-206, 217`; `ui.ts:1, 233, 266-269, 357`; `game.ts:40, 54, 135`; `storage-page.ts:105`; `stats.ts:1-2, 150`; `local.ts:1-5`; `bench.worker.ts:1-2`; `images.ts:2, 11, 20-23`; `build-images.sh:4, 19, 24`; `make-og-image.mjs:2-4`. Test files have no comments.

### K1 MEDIUM. `web/src/styles.css`

- Lines 1-9: rule id, history and a wrong radius count. Replace with:
  ```
  /*
    wasmr "Living room" styles (see DESIGN.md).
    - The selected game's key art fills the screen; the interface sits on top of it.
    - --accent is the selected game's colour: Play, focus ring, active tab, progress. The rest is greyscale.
    - Radii: 8px art, 10px controls, 14px panels and dialogs.
    - Motion: the backdrop crossfades and the selected tile grows. Nothing loops; reduced motion turns it off.
  */
  ```
- Lines 47, 63, 89, 113, 137, 177, 215, 256: decorative dash banners. Replace with plain labels: `/* Backdrop */`, `/* Top bar */`, `/* Home */`, `/* Tile rail */`, `/* Dialogs */`, `/* Game and Storage pages */`, `/* Play page */`, `/* Breakpoints */`.
- Line 305: delete, with the rules it labels (F20).

### K2 LOW. `web/src/showcase.css`

- Lines 1 and 3: delete with the file (UI19). If the file stays, line 1 becomes "Library groups. Loaded after styles.css." and line 3 stays.

### K3 LOW. `web/src/library.ts`

- Line 30: a choice attributed to a person. Replace with `/** By profile order, best first. */` once UI19 and F20 land; until then `/** Featured games first, then by profile order (best first); coming-soon games last. */`.

### K4 LOW. `web/src/images.ts`

- Line 1: replace with `// Responsive art: AVIF with a WebP fallback at several widths.`

### K5 LOW. `scripts/build-images.sh`

- Lines 2-3: replace with
  ```
  # Generate responsive AVIF and WebP images from the originals in web/art-src/.
  # Output: web/public/img/<kind>/<name>-<width>.{avif,webp}
  ```

### K6 LOW. `web/src/device.ts`

- Line 66: record path. Replace with `// Score 1.0 is an Apple M4 Pro running Chrome.`
- Line 183: decorative banner. Replace with `// In-app and private browsers`.

### K7 LOW. `web/src/game.ts`

- Line 170: replace with `// Saves`.
- Line 241: replace with `// Controller mapping`.

### K8 LOW. `web/src/storage-page.ts`

- Line 116: replace with `// Backup and restore`.

### K9 LOW. `web/src/ui.ts`

- Line 207: names a parameter that does not exist. Replace with `/** Wire the masthead's "This computer" status and its dialog. \`gameFor\` picks the game to check against. */`.

## Notes for other files (not fixed here)

- Backend fix (audit 007): profile accent (F13), credits and licence text (W1, W5), `featured` and `comingSoon` fields (UI19, F20), orphaned storage helper (F16), Sentry loading (F26).
- Player fix (audit 006): unknown-game handling on `/play` (F17); `play.ts:547-551` coming-soon branch (F20).
- Browser tests (backend fix, audit 007): `e2e/smoke.spec.ts:27` (featured label test) and `:119-123` (coming-soon test that always skips).
- Docs fix (audit 008): DESIGN.md still names "NFS blue", "Coming soon" games and the shelf filter text, and points to `records/theme-mockups/` and `records/research-library-features.md`; its first line credits an AI assistant. Bring it in line with the four-game library when UI19 and F20 land.

## Recommended to fix

In this order:

1. F13, F14, F15, F16: contrast of the default game, the wrong first image, the keyboard trap, and invisible storage. Each is small and affects every visitor or a whole task.
2. W1, W2, W3, W4, W5: licence and honesty copy. Text-only changes.
3. F17, F18, F19, F21: old links, live region, upscaled art, check-mark labels.
4. UI19 and F20 together (removes `showcase.css`, the grouping and the coming-soon branches, plus the two e2e tests).
5. UI20 and UI21 when better art is sourced; UI22 and UI23 in the same pass as the favicon decision.
6. K1 to K9: comments only, no code change.
7. W6, F23, F24: quick copy and layout touches.

## Recommended to skip

- F26 (SDK weight): loads at idle and never blocks the page; error reports are wanted in production. Revisit only if JS weight becomes a goal.
- F25 (static canonical): major crawlers run scripts and the sitemap lists each game URL; low return.
- F22 (blocked site data): rare setting, and games cannot be stored in it anyway; a blank page there costs little. Fix only if it shows up in reports.
- UI24 beyond the header comment: token cleanup is cosmetic; do it the next time those rules change.
- UI25 and W7: polish with no effect on use; re-render the preview card only when W3's wording changes.
- The tile resize animates `width` and `height` (layout properties). With four tiles the cost is negligible, and DESIGN.md asks for this motion.

## Follow-up (2026-12-20)

Branch `fix/audit-pages` (from `545a019`). Commits: `87c3fdd` Show SuperTuxKart's art first and simplify the game shelf; `8d8b950` Fix keyboard remapping, old game links and licence copy; `0db1b45` Tidy comments on the site pages. Each commit passed `npm ci --ignore-scripts && npm run check && npm run build` (lint clean, typecheck clean, 35 of 35 unit tests in 8 files). Browser tests could not run on this machine; the new ones in `web/e2e/pages.spec.ts` run in CI.

| Id | Status | What changed | Proof |
| --- | --- | --- | --- |
| F13 | Handoff (player fix (audit 006)) | Profile accent; nothing in site-page files | |
| F14 | Fixed | `index.html` static backdrop is SuperTuxKart (`data-game`, srcsets 960/1600, 1600 × 740, `40% 30%`). No inline script: the CSP would block it | `src/pages.test.ts` checks the static picture against the first game by `order`, its widths, size and position |
| F15 | Fixed | `game.ts`: Tab never captured, Escape cancels, Enter/Space on other controls work, focus returns to the row's button after every redraw, prompt and result go to `#pad-status`; "Esc key" and "Tab key" choice buttons | `e2e/pages.spec.ts` "controller remapping works from the keyboard"; existing `gamepad.spec.ts` remap flow unchanged |
| F16 | Handoff (player fix (audit 006)) | Storage page row waits for an orphaned-files helper | |
| F17 | Fixed (game page) | `game.ts` body moved into `start(game)`; unknown id calls `showNotFound()`: lists current games as links, hides the device button, no throw. `/play` side is player fix (audit 006) | `e2e/pages.spec.ts` "an old game link lists the games there are" (no `pageerror`); smoke "unknown game page says so" still matches |
| F18 | Fixed | `aria-live` removed from both heroes; `<main>` wraps hero and rail (`.home > main` is a flex column so the rail stays at the bottom); tiles have `aria-describedby` to their state line | Code review; not rendered |
| F19 | Fixed (art replacement skipped) | `images.ts` `widthsFor()` lists only widths up to the source width; `build-images.sh` skips larger targets (shellcheck clean); 8 upscaled files removed (SuperTuxKart and Caesar III 2560 key art, Half-Life and Max Payne 720 box art) | `images.test.ts` `widthsFor`; `pages.test.ts` checks every listed width has AVIF and WebP files |
| F20 | Fixed (site pages) | Coming-soon branches removed from `library.ts`, `feature.ts`, `styles.css`. Field and play page branch are player fix (audit 006) | `grep comingSoon` in scope: 0 |
| F21 | Fixed (site pages) | `ui.ts` check marks: glyph `aria-hidden`, visually hidden "Pass: / Warning: / Fail: / Note: " before the label. `play.ts` has its own copy (player fix (audit 006)) | Code review |
| F22 | Skipped | As recommended | |
| F23 | Fixed | Restore calls `refresh()` instead of reloading, so the message stays | Code review |
| F24 | Fixed | `.table-actions` wraps; at 480 px the end group takes the full width | Not rendered |
| F25, F26 | Skipped | As recommended (F26 is backend fix (audit 007)) | |
| UI19 | Fixed (smoke test handoff) | Groups, `showcase.css`, `groupLabel` and the featured sort key removed; one tile size; order by profile `order`. The uppercase shelf labels went with the groups | Shelf order unchanged (orders 1 to 4 match the old featured-first order) |
| UI20 to UI23 | Skipped | Art, 404/offline pages, favicon and theme colours left for the art and favicon pass. The favicon and app icons were replaced with the logo on 2026-12-20 (`20012dd`); the art, the 404 and offline pages and the theme colours are still open | |
| UI24, UI25 | Skipped | Token drift and the preview image re-render (needs Chrome); preview alt text fixed under W2 | |
| W1 | Fixed (profile credits handoff) | About: Boxedwine named only for the three demos; SuperTuxKart built from the official 1.5 release; Licences item: code GPL v3 or later with the 1.5 source link, art licences (track CC BY-SA 4.0, karts and logo mostly CC BY-SA 3.0 with some GPL parts), site art keeps those licences, what the package trims | Upstream `COPYING` at tag 1.5 ("version 3 ... or any later version"); `licenses.txt` for the Lighthouse track, the four karts and the logo read from stk-assets (SourceForge HEAD, not the 1.5 tag); trim facts from `scripts/trim-supertuxkart.py` |
| W2 | Fixed | `og:image:alt` on all four pages names Half-Life, Max Payne and SuperTuxKart | `grep "Need for Speed"` in scope: 0 |
| W3 | Fixed | "Real PC games in your browser" in titles, `og:title`, description, manifest (no "instantly"), About lede; game page description drops "classic" | `grep -i classic` in scope: 0 |
| W4 | Fixed | "works with standard gamepads in Chrome, Edge and Brave" | |
| W5 | Fixed (footers); Handoff (Caesar III credit, player fix (audit 006)) | All footers: "Games and art belong to their rights holders." | |
| W6 | Fixed | "Installed. Nothing to download."; phone hint "need a desktop browser on a computer"; score shown as "Score 63 (an Apple M4 Pro scores 100)" and the requirement likewise | `device.test.ts` passes |
| W7 | Fixed | Rail count shows only the number under "All" | |
| K1 to K9 | Fixed | K1 header and labels; K2 by deleting the file; K3 in `87c3fdd` with the code it describes; K4 to K9 in `0db1b45`. Also from audit 007: K16 to K20; from audit 008 H11: the four site-page items | `0db1b45` changes comment lines only: a script strips comments from both versions of each changed file and compares the rest ([tools/comments_only.py](tools/comments_only.py), run as `python3 -I docs/audits/tools/comments_only.py HEAD~1`); all 7 files match, and a deliberate code edit was caught |

### Handoffs

- Backend fix (audit 007) (`e2e/smoke.spec.ts`): delete "featured games come first, under their own label" (it now fails: no `.rail-group`); simplify the sort in "games are listed featured first, then best first" to `order` then title (passes today); delete "a coming-soon game can't be played" with the field. Land with or before this branch, or CI fails.
- Player fix (audit 006): remove `featured` and `comingSoon` from `catalog.ts` and the profiles, and the `play.ts` coming-soon branch; SuperTuxKart accent `#b8501a` (F13); unknown game on `/play` (F17); the same check-mark fix in `play.ts:129-133` (F21); profile credits: SuperTuxKart key art "CC BY-SA 4.0" and box art licence wording to match About, Caesar III credit wording (W1, W5); an orphaned-files helper for F16, after which the Storage page needs a "Games no longer in the library" row (site pages fix (audit 005) follow-up).
- Docs fix (audit 008): `README.md:11` still says "the first three are featured at the top of the library"; DESIGN.md still describes featured groups, coming-soon games and NFS blue; `styles.css` header points to `DESIGN.md`, so keep or update that path if it moves.
- About page error-report text (`about.ts`) depends on backend fix (audit 007)'s choice for audit 007 C16.
