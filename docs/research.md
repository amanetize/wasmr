# Research

Two pieces of research: the runtime study written on 2026-12-18, before any code, and the library features study of 2026-12-19. Both are kept as written, apart from wording; what happened next is in [results](results.md) and [decisions](decisions/README.md).

## Runtime study (2026-12-18)

### Goal

Build a website where a visitor opens a game page, clicks Play, and plays an original Windows game inside the browser. Boxedwine executes the original Windows executable within its WebAssembly environment. The browser uses the visitor's CPU, GPU, RAM and storage.

The visitor does not install Wine, launch a desktop application, or manually supply an executable for the hosted games. Game files still download into the browser as part of loading the game.

This is a reusable binary-execution platform. We use the source of the runtime to build Boxedwine; we do not need to compile each game's source code.

### Scope

- Target desktop Brave and Chrome first.
- Use a freely distributable game or demo for the first hosted game.
- Start with compatible 32-bit Windows games.
- Keep the upstream engine and dependencies intact during the first implementation.
- Build game pages, packaging, launch profiles, and save controls around upstream capabilities.
- Deliver one working game URL, then add a second game using the same runtime.

Modern 64-bit Windows games, native macOS executables, multiplayer, arbitrary installers, and a universal EXE importer are later investigations. Compatibility is established game by game; this initial scope does not promise to run every Windows game.

### Findings and evidence

| Finding | Evidence | Implication |
| --- | --- | --- |
| Boxedwine has an existing browser implementation and published game examples. | [Official browser examples](https://boxedwine.org/v/26R1/) | Reproduce upstream before adding our application. |
| The latest tagged release found during research was 26R1. | [Releases](https://github.com/danoon2/Boxedwine/releases) | Distinguish release binaries from development features. |
| The development README describes 26R2 browser JIT and Direct3D support through 9.0c. | [Development README](https://github.com/danoon2/Boxedwine/blob/master/README.md) | Evaluate and pin a development snapshot for the game runtime. |
| Browser builds and the Wine filesystem must match. Current instructions reference Wine 11 filesystem revision 66. | [Build instructions](https://github.com/danoon2/Boxedwine/blob/master/docs/How-To-Build-Boxedwine.md) | Version the engine and filesystem as one deployment unit. |
| The documented browser test environment pins Emscripten 5.0.7. | [Build instructions](https://github.com/danoon2/Boxedwine/blob/master/docs/How-To-Build-Boxedwine.md) | Use this as an initial reproducibility reference; confirm the toolchain against the selected commit. |
| ExeBrowser is an independent website built around Boxedwine. Its documented Wine stack is older. | [ExeBrowser](https://github.com/andrewnakas/exebrowser) | Reference its integration pattern without adopting its old runtime stack. |
| An independent VST loader runs unmodified Windows plugin binaries with pinned Boxedwine builds. | [PrometheOS VST loader](https://github.com/dahlgrenmartin/prometheos-webclap-vstloader) | Reference its reproducible packaging; it is not evidence of game compatibility. |
| js-dos supports DOS and Windows 9x environments in browsers. | [js-dos](https://v8.js-dos.com/) | A possible future backend for games better suited to that environment. |

These findings come from published implementations, source, and documentation. They had not been reproduced or measured on the test machine at the time. References to development branches describe their state at research time.

### Architecture

```text
Game page and Play button
          |
          v
Game profile: files, executable, working directory, settings
          |
          v
Existing Boxedwine browser shell
          |
          v
Boxedwine WebAssembly runtime + matching Wine environment
          |
          v
Original Windows executable and game data
          |
          v
Browser display, audio, input, and persistent storage
```

The website server delivers files. It does not run a gaming VM per player or stream gameplay video. During development, a local HTTP server serves those same files to the browser.

### Components

| Component | Decision |
| --- | --- |
| Execution engine | Pin a tested Boxedwine development commit containing the browser JIT. |
| Windows environment | Use the matching upstream Wine filesystem. Start with the complete filesystem to avoid missing-component failures. |
| Build tools | Pin Emscripten and build configuration once the selected snapshot passes validation. |
| Execution modes | Compare upstream `jit` and `multiThreadedJit` using actual gameplay; select per game from measured results. |
| Graphics, audio, input | Reuse upstream browser bridges. |
| Storage | Integrate upstream IndexedDB persistence and add save export/import. |
| Frontend | A small TypeScript/Vite application surrounding the runtime page. Keep generated engine files intact. |
| Hosting | Static website hosting plus object storage for large packages. Verify isolation headers and range behaviour where required. |
| Testing | Real Brave and Chrome gameplay checks, with browser automation for repeatable launch and persistence checks. |

Exact commit, SDK version, filesystem revision, and checksums remain to be locked after the first successful reproduction. The current proposal is not an already validated package combination.

### First game and reference workload

#### Public game candidate: OpenArena

Use OpenArena's existing 32-bit Windows executable unchanged. It provides substantial 3D gameplay and bot matches. Its published release notes state that the program and data are GPL licensed.

- [Official release files](https://sourceforge.net/projects/oarena/files/)
- [Release notes and licence statement](https://sources.debian.org/src/openarena-088-data/0.8.8-14/readme_088.txt/)

OpenArena's compatibility with our selected Boxedwine browser build is unverified. Confirm the exact executable architecture and dependencies, then test actual gameplay. Hosting packages will retain the required notices and corresponding source information.

#### Runtime reference: upstream examples

First reproduce a reference application using upstream's own shell. For a 3D diagnostic reference, upstream documents System Shock 2 demo checks that include entering gameplay and verifying mouse capture after the renderer transition.

- [Upstream browser regression instructions](https://github.com/danoon2/Boxedwine/blob/master/project/emscripten/buildInstructions.md)

The diagnostic reference is separate from the public game selection. A demo being available online does not by itself establish permission to redistribute it.

### Implementation stages

#### A. Reproduce upstream

1. Inspect the test machine's installed build tools and browsers.
2. Obtain a specific upstream commit and its documented build dependencies.
3. Build the browser runtime without core modifications.
4. Supply the matching Wine filesystem and serve using upstream's local server.
5. Launch a reference application in Brave and Chrome.
6. Record commit, toolchain, filesystem revision, checksums, and launch configuration.

Complete when the same reference workload runs in both browsers with a repeatable setup.

#### B. Prove game compatibility

1. Obtain the original OpenArena release and identify its Windows executable and required data.
2. Prepare its filesystem layout and launch profile using upstream mechanisms.
3. Compare the JIT modes and supported graphics configuration.
4. Enter a bot match and verify rendering, movement, mouse capture, sound, and restart.
5. Record startup time, package size, RAM use and gameplay performance.

Complete when actual gameplay is usable in both browsers. A title screen or main menu alone is insufficient.

If OpenArena fails, classify whether the cause is packaging, configuration, missing dependencies, or runtime compatibility. Try documented configuration first. A requirement for substantial core changes triggers a game-selection review before frontend work proceeds.

#### C. Prove persistence

1. Integrate the existing persistence mechanism.
2. Establish separate writable data for each game.
3. Verify settings and any game progress survive browser closure and reopening.
4. Add export/import and verify a restored backup.

Complete when persistence works in both browsers and one game's writable files do not overwrite another's.

#### D. Build the click-and-play website

1. Create a game page with Play, loading progress, fullscreen, restart, and error reporting.
2. Load the game profile and its hosted files automatically.
3. Connect the page to the existing runtime shell through a small integration layer.
4. Preserve generated engine filenames and relative resource paths.
5. Test a fresh browser session without pre-existing game files.

Complete when a visitor can open the page and play without manually choosing an EXE or installing software.

#### E. Demonstrate reuse

Add a second compatible, distributable Windows game using another package and profile. Its executable remains unchanged.

Complete when both games use the same runtime version and frontend, with independently persistent settings and progress.

#### F. Publish

1. Host the website and versioned engine/game packages.
2. Configure HTTPS, Wasm content types, caching, and required COOP/COEP headers.
3. Verify object-storage responses and any range requests used by the selected loading mode.
4. Test cold loading, repeat loading, interrupted loading, gameplay, and save restoration in both browsers.
5. Publish package provenance, notices, source information, and compatibility results.

Complete when the public URL reproduces the locally validated experience.

### Ownership

| Reuse from upstream | Build in this project |
| --- | --- |
| CPU emulator and Wasm JIT | Game catalogue and game pages |
| Wine integration and filesystem | Versioned game packages and launch profiles |
| Graphics, audio, and input bridges | Loading, restart, and error presentation |
| Existing persistence mechanisms | Save controls and per-game isolation |
| Browser build system | Reproducible build/deployment records |

Keep custom application code separate from upstream. A runtime change should follow a reproduced compatibility issue and remain a small, traceable patch suitable for an upstream report or contribution.

### First deliverable

One URL that starts a substantial original Windows game inside Brave and Chrome, with working controls, audio, and persistent settings/progress where supported by the game.

The next step at the time was Stage A: reproduce the unchanged upstream runtime. The current split between upstream and this project is in [architecture](architecture.md).

## Library features study (2026-12-19)

Date: 2026-12-19. Part of the UI loop. The goal: decide what each game shows and how players manage what the site stores on their computer.

### What established platforms do

| Feature | Steam | Xbox app (PC) | Epic / GOG (general practice) | Browser portals (CrazyGames, Poki) |
| --- | --- | --- | --- | --- |
| Size of the game | Size on disk under Properties > Installed Files; required space shown before install | Shown in Manage > Files | Shown in Manage | Not shown (games stream, nothing to manage) |
| Play time and last played | Yes, on the game page; the library can be sorted by last played | Yes (time played) | Yes | Recently played lists are common; not confirmed from official docs |
| Remove the game | Uninstall; cloud saves are kept | Uninstall; saved data is managed separately | Uninstall | Not applicable |
| Manage saves separately | Steam Cloud status; saves survive uninstall | Manage game > Saved data: delete local, or local and cloud | Cloud save toggle | Not applicable |
| Partial removal (add-ons or parts) | DLC can be toggled per game | Add-ons installed or removed individually | Varies | Not applicable |
| Check or repair files | "Verify integrity of game files" (re-downloads bad files) | "Verify and repair" | "Verify" | Not applicable |
| Storage overview across games | Settings > Storage: per-game sizes, sort, bulk uninstall | Manage > Free up space, with recommendations | Varies | Not applicable |
| Fullscreen and controls | Game controls the window | Game controls the window | Game controls the window | A fullscreen button in the game frame; a controls or how-to-play section on the game page |

Sources:
- [Helpdeskgeek: Steam storage](https://helpdeskgeek.com/how-to-check-steam-games-storage-use-in-windows/)
- [PC Gamer: Steam shows required space before install](https://www.pcgamer.com/steam-will-now-tell-you-how-much-space-a-game-requires-before-you-try-to-install-it)
- [Steam community: size on disk](https://steamcommunity.com/discussions/forum/1/3430075523254096266)
- [Verify integrity guide](https://www.positioniseverything.net/how-to-verify-the-integrity-of-game-files-on-steam/)
- [Pure Xbox: Free up space](https://purexbox.com/news/2025/03/new-xbox-insider-update-aims-to-help-free-up-storage-space)
- [Stealth Optional: Xbox saved data](https://stealthoptional.com/how-to/how-to-delete-save-data-on-xbox-one-and-xbox-series-x-s-how-to-delete-cloud-saves-and-local-saves/)
- [CrazyGames docs](https://docs.crazygames.com/faq/)

Some Xbox PC menu names were only confirmed for the console version. Portal "recently played" behaviour was not confirmed from official sources.

### What wasmr can measure and do (browser, no server)

| Item | How | Notes |
| --- | --- | --- |
| Game files on this computer | Cache Storage entries per package (known sizes) | Exact |
| Shared Windows runtime (217 MB) | One Cache Storage entry, used by every game | Removing it affects all games |
| Saves and settings | Already persisted by the engine: IndexedDB database per game, named after its package (`configureBrowserStorage()` in `boxedwine-shell.js`) | Size measurable; deletable per game |
| Total use and space available | `navigator.storage.estimate()`; `persisted()` shows whether the browser may evict it | The quota is browser-defined |
| Play time, last played, sessions | Counted by our play screen, only while the game runs and is not paused; stored locally | Never leaves the browser |
| Check and repair files | SHA-256 of the stored package against the manifest (Phase 3); re-download on mismatch | Takes a few seconds per 100 MB |
| Updates | Package and engine version in the profile; "Update available" when it changes | Needs Phase 3 versioning |
| Cloud saves | Not possible without a server | A later option: export and import files (Phase 4) |
| Add-ons or DLC | None of our games has them | Not applicable |

### Outcome

All four per-game panels, pick-what-to-remove, and a library-wide Storage page were built; the result is described in [design](design.md), "Library features".
