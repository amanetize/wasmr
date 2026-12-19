# Website v1 record: library and play screen

Date: 2026-12-19. Status: working locally in the in-app Chromium. Not yet tested by hand in Chrome and Brave.

## What exists

- `web/`: Vite 7 and TypeScript 5.9 in strict mode.
  - `index.html` + `src/library.ts`: the library. A hero for the selected game, a game grid, and a device panel.
  - `play.html` + `src/play.ts`: the play screen.
  - `404.html`.
- `profiles/*.json`: one per game. Title, art, package, launch options, ready rule, auto-keys, controls and requirements. Read by Vite at build time.
- `web/public/sw.js`: service worker. Serves `/engine/*` from Cache Storage (`CACHE_VERSION = wasmr-v1-c2136e3a-fs66`).
- `scripts/serve-site.sh`: builds the site and lays out `runtime/site/` as it will be hosted:
  - `/`: the site
  - `/engine/`: the unmodified Boxedwine build, the Wine filesystem as `boxedwine.zip`, and the game packages
  - It then serves the result with `scripts/static-server.mjs`, which sends the production headers (COOP/COEP/CORP, nosniff, content types, cache rules, the 404 page).

Run: `scripts/serve-site.sh jit 8080`, then open http://127.0.0.1:8080/

## How the play screen drives the engine (no engine changes)

1. Device check: browser and version, WebGL 2, memory, storage, and a 250 ms CPU test.
2. Download the runtime and the game package with progress into Cache Storage. Without a service worker, it falls back to the normal browser cache.
3. Load `/engine/boxedwine.html?...&auto=false` in a same-origin iframe, injecting CSS that hides the shell's controls, console and loading UI.
4. When the shell shows its Start button: tick its "Lock/hide mouse pointer" option (which hides the double cursor), then click Start.
5. Read the shell's log textarea:
   - "Launching" → the "Launch game" step.
   - A profile's `autoKeys` press keys for the player (Max Payne: Enter on its launcher dialog).
   - A profile's `ready` rule lifts the loader. The fallback is 180 s.
6. The "Click to play" veil lets clicks through (`pointer-events: none`). The first click inside the game frame turns on sound (the engine opens audio only after a click in its own frame) and captures the mouse.
7. Tab hidden for 30 s: `Module.pauseMainLoop()` and suspend the AudioContext. Resume from the pause card. 5 minutes idle → pause ("Still playing?"); never unloaded automatically (user's choice).
8. Library: a two-step "Remove from this device" button deletes the game's package from storage, and the shared runtime too if no other game is stored. Not yet verified, because the in-app browser has no service worker.

## Measurements

| Check | Result |
| --- | --- |
| Max Payne process, running at the menu | 105% CPU, 1.68 GB |
| Same process, paused (tab hidden) | 4.7% CPU, a 95% drop |
| Max Payne: start to menu, with auto-Enter on the launcher | about 45 s (local files) |
| Half-Life: start to menu | about 30 s |
| NFS HP2: start to title | about 40 s |
| Download of 353 MB from localhost | about 3 s |

## Findings

- The engine opens game audio only after a user click inside its own frame, so the ready signal cannot rely on audio. This led to the click-through veil design.
- The Max Payne demo ignores `-skipstartup`. A synthetic Enter on its launcher works, which also proves that synthetic key events reach games (the basis for controller support).
- The in-app browser blocks service workers ("unknown error when fetching the script"); handled with a fallback.
- A hidden tab throttles engine boot heavily (Half-Life stalled at about 160 MIPS while the pane was hidden). Real players watching the tab are unaffected.
- Half-Life runs windowed and draws its own Windows minimise and close buttons. Look for a fullscreen launch option.
- Pointer lock did not engage in the in-app browser; it needs a check in Chrome and Brave.

## Open items

- Manual run in Chrome and Brave: sound, mouse capture, fullscreen, pause and resume, idle stop.
- Covers are cropped test screenshots; proper art is still to do.
- The startup timeline trace (`console.debug`) is still in place for tuning.
