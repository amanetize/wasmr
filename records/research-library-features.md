# Research: per-game info and storage management

Date: 2026-12-19. Part of the UI loop (BUILD-PLAN "Working method"). The goal: decide what each game shows and how players manage what the site stores on their computer.

## What established platforms do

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

## What wasmr can actually measure and do (browser, no server)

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

## Decisions needed

Asked in chat; the answers will be recorded in `DESIGN.md` and `BUILD-PLAN.md`.
