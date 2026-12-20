# Audit 006: player and storage (2026-12-20)

Code at `main` 545a019. Read-only audit; nothing in the repository was changed.

## Scope

UI and frontend for the play page, backend and security for saves, storage, the service worker and the engine-page guard, and a comment audit.

Files in scope (a later fix pass owns these):

- `web/play.html`
- `web/src/play.ts`, `gamepad.ts`, `saves.ts`, `storage.ts`, `packages.ts`, `catalog.ts`, `runtime.json`, `version.ts` and their `*.test.ts`
- `web/sw.template.js`, `web/public/engine/guard.js`
- `profiles/*.json`
- `web/e2e/packages.spec.ts`, `saves.spec.ts`, `gamepad.spec.ts`

Issues found outside these files are marked with the fix area that owns them: site pages (audit 005), backend (audit 007) or docs (audit 008). `engine/jit/**` is upstream Boxedwine: read for context only, no edits proposed.

Closed baseline, not re-reported: `records/security-audit-001.md` (C1 to C14, including C6 "joined files not whole-file hashed", rejected there), `anti-slop/audit-003-frontend-2026-12-19.md`, `anti-slop/audit-004-backend-2026-12-19.md`.

Never audited before, covered here: save export, import and full backup; controller layouts and remapping; mouse capture and cursor following; the SuperTuxKart profile against the guard; storage measurement of save databases; the service worker update flow; two play-test issues (macOS cursor in SuperTuxKart, two cursors in Max Payne).

### Done criteria for the fix pass

1. Every finding listed under "Recommended to fix" is fixed, and the test named in it exists, failed before the fix and passes after.
2. `npm run check` (lint, typecheck, unit tests) passes in `web/`.
3. `e2e/gamepad.spec.ts`, `saves.spec.ts` and `packages.spec.ts` pass on a machine with the game files.
4. Every comment item K1 to K24 is applied, and this search over the in-scope files returns nothing: `grep -rnE` over `web/src`, `web/sw.template.js` and `web/public/engine` for choice attributions, `records/` paths, audit ids (`C[0-9]+ and C[0-9]+`) and `---- ` banners.
5. SuperTuxKart and Max Payne are checked by hand on macOS with a real mouse for the cursor items (P13, P14).

## Rule sets applied

- antislop core (core filter: purpose test, Hard Gate rules R-25, R-26, R-27, R-32, R-35, R-39)
- antislop code comments (comment hygiene: decorative separators, workflow narration, over-explained comments, history leaks)
- Engineering rules distilled from *Code Complete* (routine size and complexity, trust-boundary validation, error handling at the right level)
- antislop accessibility (live regions, dialogs, keyboard traps, state feedback)

## Measurements

### Unit tests

`npm ci --ignore-scripts && npm test` in a copy of the repo: **31 tests in 7 files, all passing** (vitest 5.1.2, 506 ms). Browser tests were not run: they need about 800 MB of game files that are not in this checkout.

Two probe tests were run in the copy to check findings (not committed anywhere):

- The SuperTuxKart controller mapping sends `keydown ArrowUp, keydown ArrowUp, keyup ArrowUp` when the right trigger stays held and the stick goes up and back (P2). Expected: one `keydown` and nothing else.
- `validateSaveFile` accepts a symbolic-link mode, a negative mode, a timestamp of `1e300`, contents `"!!!not base64"` and a duplicated path, and `fromBase64` then throws on those contents (S-P1, S-P4).

### Lines per module

| File | Lines |
| --- | ---: |
| `web/src/play.ts` | 657 |
| `web/src/packages.ts` | 309 |
| `web/src/gamepad.ts` | 305 |
| `web/src/saves.ts` | 228 |
| `web/src/storage.ts` | 140 |
| `web/src/catalog.ts` | 132 |
| `web/sw.template.js` | 77 |
| `web/play.html` | 63 |
| `web/public/engine/guard.js` | 58 |
| `web/src/version.ts` | 8 |
| `web/src/runtime.json` | 8 |
| `profiles/*.json` | 65 to 101 each |
| Unit tests in scope (`gamepad`, `saves`, `storage`) | 82, 64, 31 |
| Browser tests in scope (`gamepad`, `saves`, `packages`) | 80, 85, 49 |

### Complexity hot spots in `play.ts`

Approximate decision points (`if`, loops, `catch`, `&&`, `||`, `??`, ternaries) per function:

| Function | Line | Lines | Decision points |
| --- | ---: | ---: | ---: |
| `startEngine` (mostly its 250 ms poll callback) | 193 | 72 | 31 |
| `main` | 535 | 121 | 23 |
| `prepareEngineDocument` | 165 | 27 | 11 |
| `padTick` | 452 | 20 | 10 |
| `captureOnClick` | 292 | 14 | 9 |

### Scripted counts (in-scope files)

| Pattern | Count | Where |
| --- | ---: | --- |
| `innerHTML` | 1 | `play.ts:525`, constant SVG icons only |
| `console.*` | 3 | `play.ts:357` (`?debug` only), `play.ts:638`, `packages.ts:74` |
| `any` | 0 | |
| Non-null assertions `!` | 3 in source, 4 in tests | `play.ts:86`, `play.ts:569`, `gamepad.ts:176`; tests: `gamepad.test.ts:5`, `saves.test.ts:5`, `saves.test.ts:37`, `gamepad.spec.ts:34,39` |
| Removed-game ids (`nfshp2`, `skifree`, `pacman`, `outpost2`, `norse`, `mtm`, `creepnight`, `castlewinds`, `spacecadet`) | 0 in code | Only in history records (`BUILD-PLAN.md:277`, `records/phase2-shortlist.md:22,31`) |
| `comingSoon` | 1 in scope, 10 outside | `play.ts:547`, `catalog.ts:47`; outside: `feature.ts:51-60`, `library.ts:34,50,93,109,143`, `e2e/smoke.spec.ts:13,110,120`. No profile sets it any more |

### Guard check of every profile

Each profile's engine address was rebuilt with the logic of `catalog.ts engineUrl` and tested against the patterns in `guard.js`. All four pass.

| Profile | `args` length (limit 1000) | Result |
| --- | ---: | --- |
| `supertuxkart` | 114 | pass |
| `maxpayne` | 760 | pass |
| `halflife` | 34 | pass |
| `caesar3` | 0 | pass |

## Findings

Priorities: HIGH breaks a featured game or loses player data in normal use; MEDIUM is a real defect with a narrower trigger, or a gap that will cause one; LOW is cleanup or hardening.

### P1. Controller stops working after Restart (HIGH)

**Evidence.** `play.ts:465` builds the controller bridge once: `padInput ??= new PadInput(padTarget(canvas, w), loadMapping(game))`. `padTarget` (`play.ts:425-450`) captures the canvas and window of the engine frame that existed at that moment. Restart (`play.ts:516-520`) calls `startEngine`, which removes that frame (`play.ts:197`) and creates a new one, but never clears `padInput`. Every later button press is dispatched to a detached canvas.

**Why it matters.** All three controller games are featured; after one Restart the controller is dead until the page reloads, with no message.

**Fix.** In `startEngine`, call `padInput?.releaseAll()` and set `padInput = null` before removing the old frame, so the next `padTick` binds to the new canvas.

**Test.** In `e2e/gamepad.spec.ts`: start Half-Life, press Restart, wait for `#stage[data-state=running]` again, install the `__sent` recorder in the new frame, press A, expect `keydown:Space`. Fails today (nothing recorded).

### P2. Shared controller keys release early in SuperTuxKart (HIGH)

**Evidence.** `profiles/supertuxkart.json` maps `ArrowUp` to RT, D-pad Up and the left stick (`leftStick: "arrows"`), and likewise `ArrowDown` (3 inputs), `ArrowLeft`, `ArrowRight` and `Escape` (2 each). `PadInput.fire` (`gamepad.ts:292-298`) tracks inputs by id, not by key, so each input sends its own `keydown` and `keyup`. Probe result: holding RT while the stick moves up and back sends `keydown, keydown, keyup` for `ArrowUp`. The game sees the accelerator released while RT is still held.

**Why it matters.** SuperTuxKart is the first game in the library and is labelled "full" controller support. Steering with the stick near the top while accelerating with RT drops acceleration.

**Fix.** Count holders per key code (and per mouse button) in `PadInput`: send `keydown` when the count goes from 0 to 1 and `keyup` when it returns to 0. `releaseAll` clears the counts.

**Test.** Unit test in `gamepad.test.ts` with the SuperTuxKart defaults: poll RT, then RT with stick up, then RT with stick centred; expect the log to equal `["down ArrowUp"]`. Fails today.

### P3. Restart works before there is anything to restart (MEDIUM)

**Evidence.** `btn-restart` is live from page load (`play.html:23`, handler `play.ts:516-520`). Pressed during the download, it starts the engine while the game file is still missing (the service worker falls back to the network and the engine fails), and the download later calls `startEngine` again. On the "Game not found" page, `game` is unassigned and `startEngine` throws on `game.title` (`play.ts:200`). Restart also leaves the play-time tracker running through the reload (`tracker` is only stopped by pause and hidden tab) and keeps `lockWorks = false` from an earlier failure.

**Why it matters.** A visible control with undefined behaviour (R-26); a broken first impression if pressed while waiting on a 200 MB download.

**Fix.** Disable the button until the first `startEngine` call (`disabled` attribute, which the base CSS already styles), and in `startEngine` stop the tracker and reset `lockWorks` and `lockFailures`.

**Test.** Browser test: route the game's pieces to stall, open `/play?game=supertuxkart`, expect `#btn-restart` to be disabled and `iframe.engine` count 0. Fails today (enabled, and a click creates the iframe).

### P4. Mute is lost when the engine creates its audio later or after Restart (MEDIUM)

**Evidence.** The mute button (`play.ts:522-530`) suspends `audioContext()` only if it already exists. The engine creates its `AudioContext` after the first click in the game, and Restart creates a new engine with a new context. Neither path applies `muted`; `resume()` (`play.ts:407`) only avoids resuming. Result: the button shows "muted" (`aria-pressed="true"`) while sound plays.

**Why it matters.** State shown to the player does not match what happens (C-4, R-39 state feedback).

**Fix.** Add `applyMute()` that suspends or resumes the current context, and call it from the mute handler, from `reveal()`, and on the first `pointerdown` in the engine window (the moment the engine starts audio).

**Test.** Browser test: press Mute while the loader shows, click the game after it is running, then read `Module.boxedwineAudio.context.state` in the frame; expect `"suspended"`. Fails today.

### P5. A restore while the game runs in another tab is undone without notice (MEDIUM)

**Evidence.** `restoreSaves` (`saves.ts:208-217`) writes the databases directly. A running engine keeps its own copy in RAM and persists it with IDBFS, which writes every local file whose timestamp differs and deletes every stored file it does not have (`IDBFS.reconcile`, engine `boxedwine.js`). The next persist after a restore puts the old saves back. The only protection is a sentence in the confirm dialog (`storage-page.ts:140`, `game.ts:197`).

**Why it matters.** The player is told "Saves imported" and loses them without any sign.

**Fix.** On the play page, hold a Web Lock named `wasmr-play-<game id>` while the engine runs (`navigator.locks.request` with a promise resolved on `pagehide`). In `restoreSaves`, check `navigator.locks.query()` and throw a `SaveFileError` ("Close the tab where <title> is running, then try again.") when a lock for any game in the file is held. The same check fits `removeStored` (P19).

**Test.** Browser test with two pages: page A runs Half-Life, page B imports a save for Half-Life; expect the refusal message and unchanged entry count. Fails today (import reports success).

### P6. An engine crash after the game appears goes unnoticed (MEDIUM)

**Evidence.** The failure check (`play.ts:236`, `/Unable to prepare|RuntimeError|Aborted\(|failed to compile/i`) runs only inside the startup poll, which stops at `reveal()` (`play.ts:259-262`). A crash during play leaves a frozen picture with no message and no Try again.

**Why it matters.** Error state missing for the longest phase of a session (R-27).

**Fix.** After `reveal()`, keep a slow watcher (every 2 s) on new log text for the same pattern, or set `Module.onAbort` in `prepareEngineDocument` before the engine starts, and call `fail(4, "The game stopped", "...")`.

**Test.** Browser test: once running, append `Aborted(test)` to the engine's `#output` (or call `Module.onAbort("test")`); expect the "The game stopped" dialog. Fails today.

### P7. `play.ts` carries too many responsibilities (MEDIUM)

**Evidence.** 657 lines holding step UI, engine startup rules, mouse capture, cursor following, controller bridge, idle and pause, playbar controls and the main pipeline. `startEngine` has about 31 decision points, `main` 121 lines and about 23. `sendKey` (`play.ts:368-375`) and `padTarget.key` (`play.ts:431-434`) build the same `KeyboardEventInit` twice.

**Why it matters.** Every fix above lands in the same file; P1, P3 and P4 are all state that leaks across Restart because nothing owns "one engine session".

**Fix.** Split, behaviour unchanged, in a separate change from the fixes: `engine-session.ts` (iframe, startup poll and ready rules, crash watcher, per-session state reset), `mouse.ts` (capture, cursor following, hint), `pad-bridge.ts` (`padTarget`, `padTick`), leaving `play.ts` as the pipeline. Share one `keyEvent(w, key, down)` helper.

**Test.** No new behaviour; the existing unit and browser tests must stay green. The pure part of the startup rules (P9) gains unit tests.

### P8. No test ties profiles to the engine-page guard (MEDIUM)

**Evidence.** `guard.js:10-22` halts the engine page on any setting that fails its pattern. Only Half-Life's address is exercised by browser tests (`e2e/security.spec.ts`). Max Payne's `args` are 760 of the 1000 characters allowed, so two more `reg add` lines in its profile would blank the game with no build or test failure.

**Why it matters.** A profile edit can break a featured game, with no test failing, in production.

**Fix.** A unit test that, for every profile, runs `guard.js` with stubbed `window.top` (path `/play`), `location.search = engineUrl(game)` query, `history.replaceState` and `document`, and expects no throw and an unchanged query.

**Test.** The test itself; prove it by adding a 300-character `setup` line to a test copy of a profile and watching it fail.

### P9. The startup poll rescans the whole engine log every 250 ms (LOW)

**Evidence.** Each tick reads the full `#output` value, runs `new RegExp(...)` over it once per auto key and once for the ready rule (`play.ts:247-256`), and `traceLog` splits the whole log into lines even when `?debug` is off (`play.ts:353-359`).

**Why it matters.** Work grows with log size for up to three minutes of startup on machines already near their limit.

**Fix.** Keep an offset into the log, count matches only in new text (carry the last partial line), compile each pattern once, and skip `traceLog` unless `DEBUG`.

**Test.** Unit test for an extracted `LogWatcher`: feed text in chunks that split a match across the boundary; expect the same counts as a full scan.

### P10. The loader can hide a running game for three minutes (LOW)

**Evidence.** If a profile's ready rule never matches (log text changes after an engine or game update), the loader stays until `READY_FALLBACK_MS = 180_000` (`play.ts:30`, `play.ts:259`).

**Why it matters.** A working game looks stuck; there is no way forward but waiting.

**Fix.** Once the log shows `Launching`, start a 45 s timer that adds a "Show the game" button to the loader, which calls `reveal()`. Keep the 180 s fallback.

**Test.** Unit test on the extracted startup rules: with a ready pattern that never matches, expect the "offer reveal" state 45 s after launch.

### P11. The loader's live region announces every progress tick (MEDIUM, accessibility)

**Evidence.** `play.html:30` puts `role="status" aria-live="polite"` on the whole loader, which includes the step list, the per-byte detail line and the device details. `ensureFiles` progress rewrites the detail text and re-renders the steps many times per second (`play.ts:625-636`). The progress bar is `aria-hidden` (`play.html:37`) with no `role="progressbar"`.

**Why it matters.** Screen-reader users get a stream of interrupted announcements and no usable progress value.

**Fix.** Remove the live region from the loader. Add one visually hidden `role="status"` element updated only on step changes and failures. Give the bar `role="progressbar"`, `aria-label="Download progress"` and `aria-valuenow`, updated at most once per percent.

**Test.** Browser test: count mutations of the live region during a download; expect at most one per step change. Today every progress callback mutates it.

### P12. The pause and failure dialog is not modal (LOW, accessibility)

**Evidence.** `play.html:50-56`: `role="dialog"` without `aria-modal`, `aria-describedby` or Escape handling; Tab moves behind it to the playbar and the game frame. `ui.ts confirmDialog` already uses a native `<dialog>` with `showModal()`.

**Why it matters.** Keyboard and screen-reader users can lose the dialog (R-32, R-39).

**Fix.** Use `<dialog>` with `showModal()` and `aria-describedby="message-text"`. Escape in the pause dialog runs the primary action (Resume); in the failure dialog it does nothing.

**Test.** Browser test: trigger the idle pause (lower `IDLE_PAUSE_MS` through a test hook), press Tab three times, expect focus to stay inside the dialog.

### P13. macOS: the system cursor stays visible during the SuperTuxKart race (MEDIUM, play-test issue)

**Evidence.** `profiles/supertuxkart.json` sets `"mouse": "free"`, so `captureAllowed()` (`play.ts:314-316`) is false and the player never captures the mouse. The cursor is then hidden only by the engine setting `#canvas` `style.cursor = "none"` when the game hides its Windows cursor (engine `boxedwine.js`, the `Module["canvas"].style["cursor"]` handlers). Nothing in the player hides the pointer for a keyboard-driven game.

**Likely causes, most likely first.**

1. The player clicks the game to start sound, then never moves the mouse. Chrome on macOS applies a CSS cursor change only on the next mouse move, so the arrow stays where the click left it even after the canvas switches to `cursor: none`.
2. The pointer rests outside `#canvas`: the 4:3 picture is letterboxed on a 16:10 laptop screen, and the bars belong to the engine body, which keeps the default cursor.
3. The game does not hide the Windows cursor during the race, so the engine draws it as a CSS cursor image.

**Fix.** General, profile-driven: for games with `"mouse": "free"`, while running, hide the pointer over the whole game frame after 2 s without mouse movement and show it again on movement. Add a rule to `ENGINE_CSS` such as `html.wasmr-idle-pointer, html.wasmr-idle-pointer * { cursor: none !important; }`, toggle the class from a `pointermove` listener on the engine window, and apply the same class to `#frame-wrap` in the player. This covers causes 2 and 3, and also cause 1 because the class is set while the pointer is still.

**Validation.** On macOS with a real mouse: start the race, click once, leave the mouse still; note whether the arrow stays. Then move it and note whether it disappears (cause 1) or stays over the black bars (cause 2). Log `canvas.style.cursor` with `?debug` to rule out cause 3.

**Test.** Unit test for the extracted idle-pointer helper with fake timers: after 2 s without `pointermove` the class is present; one `pointermove` removes it. Fails today (helper does not exist).

### P14. Max Payne shows two cursors (LOW, needs validation)

**Evidence.** `wantsMouse()` (`play.ts:322-325`) asks for capture only when the canvas cursor is exactly `"none"`. Max Payne draws its own cursor in its menus.

**Likely causes.**

1. With a simulated mouse (browser automation), the tool draws its own pointer indicator, and pointer lock may not engage, so the indicator and the game's drawn cursor both show. In that case real players never see it.
2. In the menus the game leaves its Windows cursor visible while drawing its own: the engine shows the Windows cursor as a CSS image, `wantsMouse()` is false, so no capture happens and both cursors show, drifting apart because the game reads relative movement.

**Fix.** If cause 2 is confirmed, add a profile value `"mouse": "capture"` that captures on every click regardless of the cursor style, and set it in `profiles/maxpayne.json`. Core logic stays general.

**Validation.** Real mouse, Max Payne main menu, `?debug`: log `canvas.style.cursor` and `document.pointerLockElement` after a click. A CSS `url(...)` cursor with no lock confirms cause 2.

**Test.** If the profile value is added: browser test that a click in the Max Payne menu engages pointer lock (`pointerLockElement` is the canvas).

### P15. The mouse hint repeats on every canvas style change (LOW)

**Evidence.** `watchGameCursor` (`play.ts:333-347`) observes every `style` attribute change on the canvas and calls `mouseHint()` each time while the game wants the mouse and is not captured; `showToast` restarts its timer, so the toast can stay over the game indefinitely.

**Fix.** Show the hint once per loss of capture (track a flag reset on `pointerlockchange` to locked).

**Test.** Browser test: with the game wanting the mouse and no capture, change the canvas style 10 times; expect the toast to hide after its timeout.

### P16. Dead and duplicated code (LOW)

**Evidence.**

- `catalog.ts:133-140` repeats `GAMES_CACHE`, `PIECES_CACHE` and `ENGINE_CACHE_PREFIX`, which are defined and imported from `version.ts`. Nothing imports the copies.
- `play.ts:547-555` and `catalog.ts:46-47`: the coming-soon path. No profile sets `comingSoon`. Outside scope it remains in `feature.ts`, `library.ts` and `e2e/smoke.spec.ts` (site pages fix, audit 005, for the library UI; docs fix, audit 008, for the smoke test).
- `play.ts:61` and `play.ts:654`: `idleTimer` is stored and then only referenced by `void idleTimer;` to quiet the linter.
- Legacy `wasmr-v1-…` cache adoption exists twice, `packages.ts:86-100` and `sw.template.js:23-35`.

**Fix.** Delete the catalog copies and `idleTimer`. Decide the coming-soon feature as a whole: keep it (generic, cheap) or remove it in one change across all fix areas. Keep cache adoption in the service worker only, and remove both copies once deployed workers have had time to run it.

**Test.** `npm run check` and the smoke tests stay green; `grep -rn "GAMES_CACHE" web/src/catalog.ts` returns nothing.

### P17. Service worker update flow edges (LOW)

**Evidence.**

- `sw.template.js:73-75`: engine files are cached with `cache.put(...)` after the response is returned, outside `event.waitUntil`, so a worker stopped right after responding can drop the write.
- `packages.ts:106-126`: `useLatestWorker` sends `SKIP_WAITING` before a game starts. The comment says nothing is running, but a game running in another tab is controlled by the same worker, and activation deletes the old engine cache (`sw.template.js:39-47`). The engine fetches its files at startup (engine `boxedwine-shell.js:771`, `:2493`), so the running game is probably unaffected, but the stated rule "never swap code under a running game" does not hold across tabs.

**Fix.** Wrap the put: `event.waitUntil(cache.put(...))`. With the Web Lock from P5, skip `SKIP_WAITING` while another tab holds a play lock, and leave the update to the existing reload prompt.

**Test.** Browser test with two pages: page A running a game, page B starting another game after a new worker is installed; expect page A's controller unchanged.

### P18. Save export builds one large string (LOW, needs validation)

**Evidence.** `exportSaves` (`saves.ts:200-205`) base64-encodes every file and calls `JSON.stringify` on the whole backup. Chrome's string limit is about 512 M characters, so a backup over roughly 380 MB of save data fails with a generic error. Import accepts up to 512 MB, so the two limits disagree.

**Fix.** Measure real save sizes first. If any game comes near the limit, stream the JSON per entry into the `CompressionStream`, and state one size limit for both directions.

**Test.** Unit test with a stubbed database of 400 MB of entries that expects an export blob (or a clear "too large" message) instead of a `RangeError`.

### P19. Removing saves reports success while the delete is blocked (LOW)

**Evidence.** `storage.ts:118-123` resolves `deleteDatabase` on `onblocked`. When a game tab holds the database open, the delete waits, the page reports the saves removed, and the running game keeps writing.

**Fix.** Resolve `"blocked"` separately and let the caller tell the player to close the game tab (UI text in `ui.ts`, fix area: site pages fix (audit 005)). Combine with the play lock from P5.

**Test.** Browser test: open a connection to a save database in the page, call `removeStored`, expect a blocked result.

## Security candidates

Each candidate was raised as a hunter, then each cited line was re-read by a verifier trying to disprove it.

### S-P1. A malformed backup wipes saves part-way through a restore (MEDIUM, confirmed)

**Hunter.** `writeDatabase` (`saves.ts:158-188`) queues `store.clear()` and then decodes each entry with `fromBase64` inside the loop. `validateSaveFile` (`saves.ts:85-89`) checks only that `contents` is a string, so a file with invalid base64 passes validation and throws at `atob` after `clear()` and some `put()` calls are queued.

**Verifier.** An exception thrown in script does not abort an IndexedDB transaction: requests already queued still commit when the transaction finishes. So the clear and the partial writes commit, and the error surfaces as "couldn't be restored". `restoreSaves` (`saves.ts:208-217`) also writes database after database and game after game, so a failure in the second game leaves the first one replaced. Probe confirmed `validateSaveFile` accepts `"!!!not base64"` and `fromBase64` throws on it. Confirmed.

**Why it matters.** A damaged or hostile backup destroys the saves it was meant to replace.

**Fix.** Check base64 in `validateSaveFile` (`/^[A-Za-z0-9+/]*={0,2}$/` and length divisible by 4). In `writeDatabase`, decode every entry before opening the transaction, and call `tx.abort()` in a `catch` around the writes. In `restoreSaves`, decode and prepare all databases first, then write.

**Test.** Browser test: seed a save database, restore a file whose second entry has contents `"!!!"`; expect a `SaveFileError` and the original entry count. Fails today (count drops).

### S-P2. Save import has no limit on decompressed size (LOW, confirmed)

**Hunter.** `decodeSaveFile` (`saves.ts:101-116`) caps the compressed file at 512 MB, then reads the whole gzip output with `new Response(...).text()`.

**Verifier.** There is no cap on the output. Gzip reaches about 1000:1 on repetitive data, so a 1 MB file expands to about 1 GB before `JSON.parse` sees it. The player must choose the file, and the effect is a crashed tab with no data change. Confirmed, low impact.

**Fix.** Read the decompression stream with a reader, count bytes, and cancel with a `SaveFileError("too large")` past a limit tied to `MAX_BYTES` (base64 inflates by 4/3, so about `MAX_BYTES * 1.4`).

**Test.** Unit test: gzip of 50 MB of spaces with the limit lowered through a parameter to 10 MB; expect `SaveFileError` without reading the rest. Fails today.

### S-P3. Measuring storage can create, then later delete, a save database (MEDIUM, needs validation)

**Hunter.** `databaseBytes` (`storage.ts:22-68`) opens a database to measure it. If the database does not exist (deleted between the `databases()` check and `open`, or in a browser without `indexedDB.databases`), `open` creates it at version 1. The code then closes it and calls `indexedDB.deleteDatabase(name)` without waiting.

**Verifier.** If the engine opens the same database (IDBFS, version 21) between creation and the delete, the engine's open runs first and keeps its connection; IDBFS has no `onversionchange` handler, so the delete stays pending until the game tab closes and then removes the database with the first saves in it. The window is small and needs the storage page and a first game start at the same moment; `e2e/saves.spec.ts:17` already works around the created-empty state. Not reproduced, so needs validation. `readDatabase` (`saves.ts:136-156`) has the same open-after-check pattern and can leave an empty database behind.

**Fix.** Never create while measuring: in `onupgradeneeded`, call `req.transaction.abort()` (aborting the upgrade of a new database leaves nothing behind) and treat the resulting `AbortError` as "does not exist". `e2e/saves.spec.ts:11` already uses this pattern. Apply the same in `readDatabase`.

**Test.** Browser test: delete `indexedDB.databases` for the page, spy on `indexedDB.deleteDatabase`, call `savesBytes` for a game with no saves; expect no `deleteDatabase` call and no new entry in the real `databases()` list. Fails today (one delete call per database).

### S-P4. Save entries are not checked for type, time or duplicates (LOW, confirmed gap, impact needs validation)

**Hunter.** `validateSaveFile` (`saves.ts:80-89`) accepts any integer `mode` and any finite `timestamp`, and allows duplicate paths, `.` segments and empty segments.

**Verifier.** IDBFS restores by mode: a symbolic-link mode calls `FS.symlink(entry.link, path)` with no `link` field, and unsupported modes fail with "node type not supported" (engine `boxedwine.js`, `storeLocalEntry`). `new Date(1e300)` is an invalid date. A hostile backup could therefore stop a game from loading its saves until they are removed on the Storage page. Paths stay inside the game's own databases (checked at `saves.ts:81-83`), so nothing outside that game is reachable. Probe confirmed all of these values pass. Export also drops the `link` field (`saves.ts:143-150`), so if the engine ever stores real links, a backup would not round-trip them.

**Fix.** Accept only directory and regular-file modes (`(mode & 0o170000) === 0o040000` or `0o100000`), require file entries to have contents and directory entries not to, bound `timestamp` to `0..8.64e15`, reject duplicate paths and `.` or empty segments.

**Test.** Extend `saves.test.ts` "rejects" cases with each value above; each must throw `SaveFileError`. Fails today.

### S-P5. The backup's own game title is shown in the replace dialog (LOW, confirmed)

**Hunter.** `validateSaveFile` keeps `g.title` from the file; the Storage page lists `saves.games.map((g) => g.title)` in the "Replace saves" dialog (`storage-page.ts:137-142`, fix area: site pages fix (audit 005)).

**Verifier.** The text is rendered as text, so there is no injection, but a file can label Half-Life saves as "Caesar III", and the player replaces the wrong game's saves. Titles are also unbounded in length. Confirmed.

**Fix.** In `validateSaveFile`, replace each `title` with the catalogue title for its id.

**Test.** Unit test: validate a file whose `title` differs from the catalogue; expect the catalogue title. Fails today.

### Rejected

| Id | Candidate | Why rejected |
| --- | --- | --- |
| S-P6 | Prototype-style keys (`__proto__`, `constructor`) in backups or controller mappings | `JSON.parse` creates own properties, and neither `validateSaveFile` nor `loadMapping` merges parsed objects; `loadMapping` reads only the 16 known button names (`gamepad.ts:172-176`). Side note outside scope: `readObjectMap` (`local.ts`, fix area: backend fix (audit 007)) copies with `out[k] = v`, so a stored `"__proto__"` key sets the result's prototype; only the site's own storage can hold it |
| S-P7 | SuperTuxKart launch arguments against the guard | All four profiles pass every pattern (table above). The guard still rejects quotes and `&` only by charset, which is the baseline C1/C2 fix |
| S-P8 | Remapped controller sends arbitrary keys | `keyFor` allows only the codes in `KEYS` (`gamepad.ts:77-113`), and synthetic events cannot leave the engine frame |
| S-P9 | Error message echoes the file's game id | Cut to 40 characters and shown with `textContent` |
| S-P10 | Regular expressions built from profile data (`ready.after`, `autoKeys`) | Profiles are build-time data from the repository |
| S-P11 | Service worker cache adoption or path keys abused | Only same-origin caches and same-origin paths are involved |

## Comments

Rules applied: plain, short English saying what the code means; no history or decision wording, no audit ids or record paths, no decorative banners, no step narration.

| # | Priority | Location | Problem | Replacement |
| --- | --- | --- | --- | --- |
| K1 | HIGH | `play.ts:486` | Decision and date leak ("User choice (2026-12-19)") | `// Idle play pauses the game; it is never unloaded.` |
| K2 | HIGH | `play.ts:491` | Decision and date leak | `// Pause 30 s after the tab is hidden, so quick tab switches don't interrupt play.` |
| K3 | HIGH | `sw.template.js:13-14` | Decision leak (choice attributed to a person) | `// A new version waits until a page asks it to take over, so code never changes under a running game.` `// The first install has nothing to replace and activates at once.` |
| K4 | HIGH | `guard.js:2-4` | Audit ids and record path ("records/security-audit-001.md, C1 and C2") | `// The upstream shell takes every setting from its own address, so a crafted link could inject markup` `// or run another program. This guard:` |
| K5 | MEDIUM | `play.ts:221-225` | Five lines, numbered step with no step 2, record path | `// The shell reads its "Lock/hide mouse pointer" box at launch; ticked, it lets the engine hide the cursor when the game hides its own.` `// Untick it once running so the shell stops capturing on every click; the player captures when the game asks.` |
| K6 | MEDIUM | `play.ts:266-270` | "Nothing sits over the game" reads as history of a removed overlay | `/** Hide the loader and hand the game to the player. The first click lands in the game frame, which lets the engine start sound and the browser allow mouse capture. */` |
| K7 | MEDIUM | `play.ts:327` | "never a layer over the game" is a policy statement | `/** Remind the player how to give the game the mouse, e.g. after Esc. */` |
| K8 | MEDIUM | `packages.ts:81-85` | History wording ("Earlier versions") | `/** Copy game files and pieces from legacy "wasmr-v1-…" caches so nothing downloads again. Copy only: an older worker may still read them, and the new one deletes them after it takes over. */` |
| K9 | MEDIUM | `sw.template.js:23` | History wording | `// Move game files and pieces out of legacy "wasmr-v1-…" caches.` |
| K10 | MEDIUM | `packages.ts:102-105` | States "nothing is running", untrue across tabs (P17) | After the P17 fix: `/** Before a game starts, let the newest service worker take over so the engine files match this page. Skipped while another tab is playing. */` |
| K11 | LOW | `play.ts:14` | Decorative banner | `// The engine page is same-origin, so the player can reach into it.` |
| K12 | LOW | `play.ts:65`, `:143`, `:381`, `:501`, `:534` | Decorative banners with empty labels | delete |
| K13 | LOW | `play.ts:417` | Decorative banner above a useful comment | delete line 417, keep 418-420 |
| K14 | LOW | `gamepad.ts:136`, `:202` | Decorative banners | delete |
| K15 | LOW | `saves.ts:43`, `:124` | Decorative banners | delete |
| K16 | LOW | `packages.ts:128` | Decorative banner | delete |
| K17 | LOW | `play.ts:156` | Does not say why the canvas focus outline is removed (R-32 needs the reason) | `/** Hide the developer shell and leave only the game canvas, scaled to fit. The canvas fills the frame, so a focus ring would draw over the game. */` |
| K18 | LOW | `play.ts:171-174` | Over-explained, four lines | `// The engine stops key and mouse events on its window in the capture phase.` `// Listen there before the engine adds its own listeners, so these run first.` |
| K19 | LOW | `play.ts:287-291` | Over-explained | `/** On a press in the game, capture the mouse if the game wants it. These games read relative movement, so without capture their cursor drifts from the real one. */` |
| K20 | LOW | `play.ts:352` | Repeats the comment on line 350 | `/** Log engine lines added since the last call (only with ?debug). */` |
| K21 | LOW | `play.ts:573` | Step narration ("1. Device") | delete |
| K22 | LOW | `play.ts:621` | Step narration ("2–3. Downloads.") | `// Each download step shows its own progress; the line under the bar shows the total.` |
| K23 | LOW | `guard.js:50-52` | Numbered step, three lines | `// scale=crisp keeps hard pixel edges on both engine canvases; the default blends them.` |
| K24 | LOW | `catalog.ts:133-140`; `e2e/saves.spec.ts:17` | Comments on dead code (P16); test comment describing the product bug fixed by S-P3 | delete with the code; delete `saves.spec.ts:17` and its guard once S-P3 is fixed |

Comments reviewed and kept as they are: module headers of `gamepad.ts`, `saves.ts`, `storage.ts`, `packages.ts`, `catalog.ts`, `version.ts`; field docs in `catalog.ts`; `play.ts:48, 52, 56, 188, 308, 310, 313, 318-321, 332, 350, 367, 418-420, 457, 509-510, 580, 605, 626`; `gamepad.ts:211-212, 217, 241, 261, 269`; `sw.template.js:1-4, 9-10, 43, 52, 63, 68`; `guard.js:5-8, 14, 25, 35, 43, 44`; test comments in `gamepad.test.ts` and the e2e specs.

## Recommended to fix

In this order, each with its test first:

1. **P2** shared controller keys (unit test, small change in `gamepad.ts`).
2. **P1** controller after Restart (one line plus browser test).
3. **S-P1** atomic restore and base64 check.
4. **P5** play lock and restore refusal (also unlocks P17 and P19).
5. **S-P3** measure without creating databases.
6. **P3** Restart disabled until the engine exists; reset per-session state.
7. **P4** mute applied to every audio context.
8. **P6** crash detection after reveal.
9. **P13** idle pointer hiding for `"mouse": "free"` games, then the macOS check.
10. **P8** guard test for every profile.
11. **P11** live region and progress bar.
12. **S-P4**, **S-P5**, **S-P2** save validation hardening (one change in `saves.ts`).
13. **K1 to K24** comments, in the same change as the code they sit on where one exists.
14. **P7** split `play.ts`, as a separate behaviour-free change after the fixes above.

## Recommended to skip

- **P14** until the validation step shows cause 2; if the double cursor appears only with simulated input, close it with a note.
- **P18** until real save sizes show a game near the limit.
- **P9** and **P10**: real but minor; fold into P7 if the startup rules move into their own module.
- **P12**: worth doing with the next UI pass, not urgent while the dialog has a focused primary button.
- **P15**, **P16**, **P17**: cleanup; do P16's coming-soon decision only as one cross-area change.
- Keyboard route out of the game frame: the engine takes Tab and most keys, so keyboard users leave the game only through browser shortcuts. A reserved chord would collide with game keys; document it on the game page (fix area: site pages fix (audit 005)) instead of changing the player.

## Follow-up (2026-12-20)

Fix pass on branch `fix/audit-player` (from `audit/2026-12` at 545a019), 17 commits, merged to `main` in `b6b1bf6`. `npm ci --ignore-scripts && npm run check` passes after every commit: lint clean, typecheck clean, unit tests 31 → 55 in 10 files. Browser tests could not run here (no Chrome, no game files); every new or changed spec type-checks against the Playwright types (the only errors are the existing missing `@types/node` ones for `node:fs` and `node:zlib`).

"Failed before" below means the new unit test was run against the code before the fix and failed.

| Id | Status | What changed | Proof |
| --- | --- | --- | --- |
| P2 | Fixed (1e45fc5) | `PadInput` counts holders per key and mouse button; key goes down with the first holder, up with the last. Each held input keeps the action it pressed, so `releaseAll` releases what was pressed even after a remap. | Unit tests "holds a key while any input mapped to it is held" and "releases a shared key once" (SuperTuxKart defaults): failed before (`down, down, up…`), pass after. |
| P1 | Fixed (88b2b11) | `startEngine` calls `padInput?.releaseAll()` and drops the bridge before replacing the frame. | Browser test "the controller still reaches the game after Restart" in `e2e/gamepad.spec.ts` (needs a machine with game files). |
| S-P1 | Fixed (9eca7dc) | `validateSaveFile` checks base64. New `prepareRestore` decodes every entry of every database before anything is written. `writeDatabase` aborts its transaction if a write throws. `restoreSaves` reads current contents first and writes them back to databases already replaced if a later one fails. Reading saves uses `openExisting` (no empty database created). | Unit tests for base64 rejection and `prepareRestore` failed before, pass after. Browser test "a backup with damaged contents is refused and the saves stay as they were". |
| P5 | Fixed (5a0a9b8) | Play page holds a shared Web Lock `wasmr-play-<id>` from engine start until `pagehide` (re-taken on `pageshow` from the back/forward cache). `restoreSaves` checks `navigator.locks.query()` first and throws `SaveFileError` "Close the tab where <title> is running, then try again. Nothing was changed." | Unit tests with stubbed `navigator.locks` (refusal happens before any IndexedDB call). Browser test "saves can't be replaced while the game runs in another tab". |
| S-P3 | Fixed (8b859d9; `readDatabase` in 9eca7dc) | `databaseBytes` and `readDatabase` use `openExisting`, which aborts the upgrade a new database needs; nothing is created or deleted. `e2e/saves.spec.ts` no longer needs its empty-database guard (K24). | Unit test with a stubbed `indexedDB` without `databases()`: failed before (no abort, a delete call), passes after. |
| P3 | Fixed (8d9b0a4) | `#btn-restart` starts `disabled`; the first `startEngine` enables it. Each start stops the play-time tracker and resets the capture failure count. | Browser test "Restart waits until there is a game to restart" in `e2e/packages.spec.ts`. |
| P4 | Fixed (4160699) | `applyMute` wraps the `resume` of each engine `AudioContext` (the engine resumes it on every key press and click) and applies mute and pause state; runs from the mute button, reveal, pause, resume and the first input after a new context appears. | Browser test "mute holds when the game starts its sound after the button was pressed" (new `e2e/play.spec.ts`). |
| P6 | Fixed (b8b1aca) | After reveal, a 2 s watcher reads only new engine log text for the startup failure pattern and shows "The game stopped" with Try again; Restart clears it. | Browser test "an engine failure during play shows a message". |
| P13 | Fixed, needs a manual macOS check (882cb29) | New `src/idle-pointer.ts`: for `"mouse": "free"` games the pointer hides after 2 s without movement (class on the engine document with a `cursor: none` rule over the whole page, inline cursor on `#frame-wrap`) and shows on the next move. Starts on reveal and resume, stops on pause, restart and failure. | Unit tests with fake timers (`src/idle-pointer.test.ts`). Browser test in SuperTuxKart. Validation on a Mac as written under P13 is still open. |
| P11 | Fixed (2840659) | Loader is no longer a live region. A visually hidden `#loader-status` announces a step when it starts or fails. The bar is `role="progressbar"`, labelled "Download progress", `aria-valuenow` updated only on whole-percent changes. | Browser test counts announcements during a full download (at most 5). |
| S-P4 | Fixed (d1c2533) | Only folder and regular-file modes; files need contents, folders must not have them; timestamps 0 to 8.64e15; no duplicate paths; no empty, `.` or `..` path parts. | Nine new "rejects" cases; failed before, pass after. |
| S-P5 | Fixed (d1c2533) | Each game's title is replaced with the library title during validation. | Unit test; failed before. |
| S-P2 | Fixed (d1c2533) | `decodeSaveFile` reads the gzip output in chunks and stops at `MAX_BYTES * 1.4` (parameter for tests), with a "too large" message; a `RangeError` while joining also maps to it. | Unit test: 5 MB of spaces under a 1 MB limit; failed before. |
| P8 | Fixed (52b1533) | New `src/guard.test.ts` runs `guard.js` (imported with `?raw`) with stubbed browser objects against every profile's `engineUrl`. | Passes for all four profiles; a 300-character extra setup line on Max Payne is stopped. |
| P15 | Fixed (2df721f) | The mouse hint shows once per loss of capture. | Code review; no browser test added. |
| P16 | Partly fixed (45bb592) | `idleTimer` removed. The catalog cache-name copies are not in the code at 545a019 (nothing to remove). Coming-soon path and legacy cache adoption left as they are: both are cross-area decisions. | `npm run check`. |
| P17 | Fixed (5a0a9b8, 45bb592) | Engine file cache write runs inside `event.waitUntil`. `useLatestWorker` skips `SKIP_WAITING` while any play lock is held. | Code review. |
| P7 | Skipped | Splitting `play.ts` is left for a later behaviour-free change. | |
| P9, P10, P12, P18 | Skipped | As recommended. | |
| P19 | Handoff | `removeStored` still resolves on `onblocked`; a blocked result needs UI text in `ui.ts`. | |
| P14 | Needs a manual check | The code shows no cause of its own: `wantsMouse()` captures only when the canvas cursor is `"none"`, which is the intended rule. No change made. | Validation below. |
| K1 to K24 | Fixed (fc3e5c1, K24 in 8b859d9) | All comment items for these files applied; the catalog dead-code comments named in K24 are not present at 545a019. | The comment commit changes comment lines only: a script over `git diff -U0` fails on any added or removed line that is not blank or a comment (75 lines checked, none failed). The done-criteria search returns nothing in this audit's files. |

Items from the other audits that land in these files:

| Id | Status | What changed |
| --- | --- | --- |
| audit-005 F13 | Fixed (86a413a) | SuperTuxKart accent `#d9661c` → `#b8501a` (5.00:1 with white). New `src/catalog.test.ts` checks every accent against white at 4.5:1. Half-Life 4.83, Max Payne 6.50, Caesar III 6.37 all pass. |
| audit-005 F16 | Fixed on the data side (b259dfa) | `findLeftovers()` and `removeLeftovers()` in `storage.ts`, built on `leftoverPaths` / `leftoverCacheEntries` / `removeCacheEntries` in `packages.ts` and `leftoverDatabases` in `storage.ts`. Page row is a handoff. Unit tests for both selections. |
| audit-005 F17 | No change | `/play` already shows "Game not found" with Back to library and does not throw or report. |
| audit-005 F20 | No change | Coming-soon fields stay until the library side decides; removing them from `catalog.ts` alone would break `library.ts` and `feature.ts`. |
| audit-007 K13, K14, K15 | Fixed (fc3e5c1) | `guard.js` header, `sw.template.js` update comment, `play.ts` record path. |
| audit-008 H11 | Fixed (fc3e5c1) | "the Mac cursor" → "the system cursor"; record path removed. |

### P14 validation steps (manual, real mouse)

1. Open `/play?game=maxpayne` on macOS with a real mouse, wait for the main menu, click once in the game.
2. In DevTools, console context set to the engine frame (`boxedwine`), run `document.getElementById("canvas").style.cursor` and `!!document.pointerLockElement`.
3. If the cursor is a `url(...)` value and the lock is `false` while two cursors show, cause 2 is confirmed: add a profile value `"mouse": "capture"` (capture on every click whatever the cursor) and set it in `profiles/maxpayne.json`.
4. If the cursor is `"none"` and the lock is `true`, or the double cursor appears only under browser automation, close P14 with a note: real players don't see it.

### Handoffs

- Site pages fix (audit 005) (Storage page, `storage-page.ts`): call `findLeftovers()` from `storage.ts` after `storageSummary()`; when `bytes > 0`, show one row "Games no longer in the library" with `formatBytes(bytes)` and a Remove button that calls `removeLeftovers(found)` and refreshes; add `bytes` to the usage line. (audit-005 F16)
- Site pages fix (audit 005) (`styles.css`): `.icon-btn:disabled` has no visual state beyond the cursor; add e.g. `opacity: 0.45` so the disabled Restart button reads as unavailable. (P3)
- Site pages fix (audit 005) (`ui.ts`; `storage.ts` belongs to this fix, the UI does not): `removeStored` reports success while a delete is blocked by an open game tab. Option: before removing saves, call `gamesPlaying(ids)` from `saves.ts` and show "Close the tab where … is running" instead. (P19)
- Site pages fix (audit 005) (`library.ts`, `feature.ts`) with backend fix (audit 007) (`smoke.spec.ts`): once the library drops the featured group and the coming-soon state, remove `featured` and `comingSoon` from `GameProfile` in `catalog.ts`, the `comingSoon` branch in `play.ts main`, and `"featured"` from the profiles. (audit-005 UI19, F20; P16)
- Backend fix (audit 007) (`security.spec.ts`): the profile-versus-guard unit test exists now (`src/guard.test.ts`); a SuperTuxKart run of the CSP browser test belongs to the backend fix. (audit-007 B16)

### Needs a manual check

- P13: on macOS with a real mouse, start SuperTuxKart, click once, leave the mouse still for 2 s and check the arrow disappears; move it and check it comes back; also check over the black bars.
- P14: the validation steps above.
