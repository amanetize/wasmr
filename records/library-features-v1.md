# Library features v1

Date: 2026-12-19. Implements the owner's choices in DESIGN.md, "Library features".

## What was built

| Piece | Files | Behaviour |
| --- | --- | --- |
| Game page | `web/game.html`, `src/game.ts` | Hero plus four sections: On this computer (game files, saves and settings, shared runtime, browser space); Play history (time, last played, sessions, clear); Files and updates (version, Check files with SHA-256, re-download, update notice); Requirements (each check with "Needs …"); Controls (full list plus controller status). |
| Manage dialog | `src/ui.ts` `openManageDialog` | Checkboxes for game files, saves and settings, and the shared runtime; live "Frees N MB"; warns that the runtime is shared, with a count of the other installed games; Esc or Cancel closes without changes. |
| Storage page | `web/storage.html`, `src/storage-page.ts` | Usage against the browser quota, persistence status, a per-game table (files, saves, last played, Manage), multi-select and "Remove from selected games", a shared runtime row, and an empty state. |
| Data layer | `src/storage.ts`, `src/stats.ts`, `src/packages.ts` | Saves are measured from the engine's per-game IndexedDB databases (`/root/<mount>/<pkg>`, `/d_drive/<mount>/<pkg>`); installed versions are kept in localStorage; `verifyFile` checks SHA-256; play time counts only while the game runs and is not paused or hidden. |
| Library | `index.html`, `src/library.ts`, `src/feature.ts` | Nav (Library, Storage), shelf ordered by most recently played, All and Installed filters with an empty state, "Played today" captions, and a link to the details page. |

Profiles gained `package.sha256`, `package.version` and `controller`.

## Click-through (built-in Chromium, 1440 × 900)

- Library, then the Installed filter: empty state shown. All: the shelf returns. No console errors except the known service-worker refusal in this browser.
- Game page (Half-Life): saves measured at 2 MB from earlier test runs; requirements show "Needs …"; speed reads "Score 170, 10 threads / Needs a score of 50 or more".
- Manage, tick Saves and settings: "Frees 2 MB". Remove selected: both IndexedDB databases deleted, dialog closed, page shows "None yet".
- Check files with the game not stored: "The game is not downloaded yet…".
- Storage page: two rows (Max Payne and NFS, 2 MB of saves each), the runtime row, and the persistence line. Selecting both, then "Remove from selected games": "Manage 2 games, 4 MB". Esc closes with nothing removed.
- Played Half-Life for about a minute: stats recorded `playMs` 29468 and 1 session. The library moved Half-Life first with "Played today".

## Not verified here (needs Chrome or Brave with a service worker)

- Game files and runtime rows with real stored packages; Check files on a stored package (hash match and mismatch); "Update available" (needs a version bump); runtime removal across games.
