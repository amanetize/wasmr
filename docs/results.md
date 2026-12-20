# Results

Every number here was measured, and each row says when, how and where it is recorded. Numbers taken before the four-game library (commit `545a019`, 2026-12-20) are marked "before `545a019`"; they describe the code at the time and need re-measuring on the current site.

## Test machine and browsers

| Item | Value |
| --- | --- |
| Machine | Apple silicon Mac, arm64, 16 GB RAM, macOS (Darwin 25.6.0) |
| Chip | Recorded as Apple M4 in the Phase 1 and JIT cache runs and as Apple M4 Pro in the Phase 2 runs and the speed score reference. The two names are not reconciled in the records |
| Browsers | Google Chrome 159; Brave Nightly 160; an embedded Chromium 156 test browser (ANGLE Metal, cross-origin isolated, no service worker, no pointer lock) for automated runs on 2026-12-19 |
| Toolchain | git 2.54.0, cmake 4.4.5, GNU Make 3.81, Node 24.10.0, npm 11.6.0, Python 3.14.6 |
| Emscripten | 5.0.7 (`263db4cffa6f9fc2ec514a70abac81362ea41849`), emsdk commit `7f4280111b8477703938110161e480c85229f710`, activated with `source $EMSDK/emsdk_env.sh` |

## Summary

| Area | Metric | Value | Date | Conditions | Source |
| --- | --- | --- | --- | --- | --- |
| Tests | Unit tests | 87 passed, 17 files | 2026-12-20 | `npx vitest run`, commit `6099d0a` | local run |
| Tests | Browser tests | 32 in 7 files, 34 runs (the security start test runs for two games) | 2026-12-20 | `playwright test --list`, commit `6099d0a` | local listing; Linux and Windows jobs in CI |
| Tests | Unit tests during audit round 2 | 31 at `545a019`, 74 at `b6b1bf6` | 2026-12-20 | `npm run check` | [audit 008](audits/008-docs.md); deploy run on main |
| Packages | Windows runtime | 216,597,433 B (217 MB), shared by every game | pinned | SHA-256 in `web/src/runtime.json` | `runtime.json` |
| Packages | SuperTuxKart | 94,758,766 B (95 MB); 311 MB on first play with the runtime | pinned | trimmed from the 1.5 installer, which carries about 690 MB of game data | `profiles/supertuxkart.json`, commit `767a19e` |
| Packages | Max Payne / Half-Life: Uplink / Caesar III | 136.0 / 51.8 / 18.2 MB | pinned | SHA-256 per profile | profiles |
| Delivery | Pieces | 16 MiB, 3 downloads at a time, up to 3 retries per piece | 2026-12-19 | `web/src/packages.ts` | [audit 004](audits/004-backend.md), B1 |
| Engine | Clean build | 61 s | 2026-12-19 | `make -j8 jit`, Emscripten 5.0.7 | Phase 1, below |
| Engine | Size on the wire | `boxedwine.wasm` 4.46 MB, 1.16 MB with Brotli | 2026-12-19 | live site | [plan](plan.md), checklist |
| Engine | Emulated speed | Notepad idle about 212 MIPS; System Shock 2 demo 600 to 950; Max Payne about 1,300; Need for Speed menu about 1,430; Half-Life about 1,650 | 2026-12-19 | embedded Chromium | Phases 1 and 2, below |
| Start | Half-Life, Start Windows to ready | 16.6 to 19.5 s (3 runs), packages installed | 2026-12-19 | local server, Chrome | JIT cache experiment, below |
| Start | Max Payne, start to menu | about 45 s, before `545a019` (old launcher path) | 2026-12-19 | local files | Phase 5, below |
| Start | Half-Life, start to menu | about 30 s, before `545a019` | 2026-12-19 | local files | Phase 5, below |
| Resources | Max Payne running / paused | 105% CPU and 1.68 GB / 4.7% CPU | 2026-12-19 | tab hidden, pause after 30 s | Phase 5, below |
| Resources | Problem that led to the pause design | 73% CPU, 23% GPU process, 2.7 GB after about 1 h in a hidden pane | 2026-12-19 | System Shock 2 demo on the upstream page | [decision 08](decisions/08-pause-and-idle.md) |
| Web | JavaScript per page, gzip | Library 13.9 KB, game 19.7 KB, Storage 15.8 KB, About 4.4 KB; plus 31.0 KB error-report SDK at idle when reports are on | 2026-12-20 | production build, commit `545a019` | [audit 005](audits/005-site-pages.md) |
| Web | CSS / font | 5.2 KB gzip shared / 41.2 KB Latin woff2 | 2026-12-20 | same | [audit 005](audits/005-site-pages.md) |
| Web | Lighthouse mobile performance | library 52 to 100, game 38 to 98, Storage 74 to 98; before `545a019` | 2026-12-19 | Lighthouse 12, slow 4G, 4x CPU | [audit 003](audits/003-frontend.md) |
| Web | LCP / TBT / CLS after the fixes | 1.7 to 1.8 s / 0 ms / 0.039 to 0.096; before `545a019` | 2026-12-19 | same | [audit 003](audits/003-frontend.md) |
| Security | Audit 001 | 15 candidates: 8 confirmed (1 medium, 4 low, 3 info), 7 rejected; 3 notes; all fixed | 2026-12-19 | finder pass, separate verifier pass | [security audit 001](audits/security-001.md) |
| Security | Audit 002 | 20 candidates: 5 confirmed (3 low, 2 info), 4 to validate, 11 rejected; 8 fixed, 2 need settings | 2026-12-20 | same method | [security audit 002](audits/security-002.md) |
| Security | CSP violations under a strict report-only policy | 3,918 WebAssembly compiles, 11 inline styles, 11 inline handlers, 1 `data:` image | 2026-12-19 | Half-Life start | [audit 004](audits/004-backend.md) |
| Deploy | Staged site | 134 files, 502 MiB, largest file 16 MiB, 6 header rules | 2026-12-20 | deploy run 29, `check-deploy.mjs` | [audit 007](audits/007-backend.md) |
| Deploy | Build job time | median 910 s, of which the malware scan 731 s (runs 20 to 29) | 2026-12-20 | GitHub Actions | [audit 007](audits/007-backend.md); scan now skipped when files are unchanged (B10) |

## Per-game results

Measured on the live site, https://wasmr.pages.dev, on 2026-12-20 at commit `b6b1bf6`, in Brave (Chromium 160) on an Intel Mac with 4 threads. Every game was already installed, so these are warm starts. Warm start is page load to the moment the player shows the game (its "running" state). The frame rate column counts browser animation frames in which the engine drew, over 8 seconds, at the screen named; that is not the game's frame rate ([decision 28](decisions/28-frame-rate-metric.md)), which is in the next section. Emulated speed is the engine's own MIPS average at that moment.

| Game | Own download | First play with runtime | Warm start | Browser frames (screen) | Emulated speed | Result |
| --- | --- | --- | --- | --- | --- | --- |
| SuperTuxKart 1.5 | 95 MB | 311 MB | 118 s | 34 fps (race start grid) | about 290 MIPS | Race starts with three AI karts |
| Max Payne demo | 136 MB | 353 MB | 81 s | 57 fps (main menu) | about 120 to 330 MIPS | Reaches the main menu after its own loading screen |
| Half-Life: Uplink | 52 MB | 268 MB | 54 s | 44 fps (level intro) | about 280 MIPS | Level starts with the HUD |
| Caesar III demo | 18 MB | 235 MB | 37 s | 20 fps (title screen) | about 150 MIPS | Title screen shows |

This machine runs the engine at roughly a fifth of the speed recorded on the Apple M4 Pro reference (600 to 1,650 MIPS in the Phase 2 runs below), so these are low-end numbers.

### Game frame rate

Frames the game cleared and presented per second ([decision 28](decisions/28-frame-rate-metric.md)), counted over 6 to 10 seconds in Brave on the same Intel Mac, 2026-12-20, at 1152x720.

| SuperTuxKart setup | Build | Scene | Game frames per second |
| --- | --- | --- | --- |
| Four karts | fresh memory on wrap only (`6c5da7a`) | race start | 5.1 to 5.3 |
| Four karts | fresh memory before every write (applied in the page) | race start | 8.4 to 9.1 |
| Solo | fresh memory on wrap only (`6c5da7a`, solo set in the page) | race start | 10.8 to 11 |
| Solo | fresh memory before every write (applied in the page) | race start | 34.9 to 36.7 |
| Solo | `5b61d7e` (live) | race start | 43 |
| Solo | `5b61d7e` (live) | driving | 40 |

With four karts, each game frame sent about 6.8 MB of vertex and index data in about 530 writes, and those writes took about 140 ms of the 190 ms frame. The game frame rates of Max Payne, Half-Life: Uplink and Caesar III have not been measured yet.

The Storage page on the same browser listed 390 MB under "Games no longer in the library", the files left from the nine removed games, which that row lets a visitor remove.

Still to measure: cold starts with an empty cache, a full race or level with sound, mouse capture and saves checked, the same table in Chrome on a faster machine, CPU and RAM while playing and paused, a physical controller, and Lighthouse on all four pages.

## Windows

Every pull request and push to `main` also stages the site on a GitHub Windows runner and runs the page, start, save and controller browser tests in Google Chrome and Microsoft Edge (`windows` job in [`deploy.yml`](../.github/workflows/deploy.yml)). The runners have no GPU and draw WebGL in software, so this checks that wasmr works on Windows, not how fast. All speed numbers on this page come from the Mac above.

First full run, 2026-12-20 (commit `27fd645`): 38 test runs in Chrome and Edge, 37 passed, 1 passed on its retry (saves locked while the game runs in another tab), 24.5 minutes. Downloading and storing the game files was several times slower than on Linux, so the tests that start a game wait 4 times longer there (`WASMR_SLOW`). On the deploy of `12a3ee9` the Chrome start test timed out twice while other tests downloaded games at the same time, which stopped that deploy. Since then the Windows tests run one at a time, wait 6 times longer and retry up to twice, and the deploy still waits for them.

## Speed score

The device check runs a short benchmark in a Web Worker and divides its operations per millisecond by `BENCH_REFERENCE_OPS_PER_MS` in `web/src/device.ts`, so the reference machine (Apple M4 Pro in Chrome) scores 1.0, shown as 100. A game's `requirements.cpuScore` is 0.4 for Caesar III, 0.5 for Half-Life: Uplink and 0.6 for Max Payne and SuperTuxKart. A score at or above the requirement passes; from 60% of it, the game "may run slowly"; below that it fails. The thresholds follow the Phase 2 ranking of how hard each game drives the emulator, but how each value was picked is not recorded, and only the reference machine has been measured.

## Phase 0: setup (2026-12-19)

| Item | Value |
| --- | --- |
| Upstream | https://github.com/danoon2/Boxedwine, commit `c2136e3aa99d24b936f889d1afaa554b1453f2c5` (2026-12-17), `26R1.0-1095-gc2136e3a`, cloned to `vendor/boxedwine` (git-ignored, unmodified) |
| Wine filesystem | revision 66: complete `https://boxedwine.org/v2/66/TinyCore15Wine11.0.zip`; compact `https://boxedwine.org/v2/66/TinyCore15Wine11.0-web.zip` |
| Browser build | `source $EMSDK/emsdk_env.sh && cd project/emscripten && make jit`; upstream's browser tests pin Emscripten 5.0.7 |

## Phase 1: reproduce upstream (2026-12-19)

Run upstream's own page locally with `scripts/serve-upstream.sh jit 8000`, which serves the build, the Wine filesystem and the reference demo with COOP and COEP headers.

Build: `make -j8 jit` on a clean tree, 61 s; `boxedwine.wasm` 4.46 MB. `multiThreadedJit` also built, wasm SHA-256 `f96a55b145107a2a38f1a0a9d431c10a29cfd7eba7dff213b6e6eed829313f81`.

| Input | Size | SHA-256 |
| --- | --- | --- |
| `TinyCore15Wine11.0.zip` (boxedwine.org/v2/66) | 216,597,433 | `68295d1f0f4ca5c6f4005027d91025c54afb04979be597ef1d3fccdf2fce462e` |
| `SystemShock2Demo-r3.zip` (reference only, never hosted) | 72,871,342 | `c51b6850882a2cb53bce901b9bfed8da020716ed91829885aee8f71471edeec5` |

| Output (`jit`) | SHA-256 |
| --- | --- |
| boxedwine.wasm | `548e82b13740ab587381c9bb81abcb2cb7eac32d9fe1eb3719da84935c49f814` |
| boxedwine.js | `aae363e3d1bb4ee55da1b1fa3b36eec40290f58bf13ced4f7ac589f7e02902f8` |
| boxedwine-shell.js | `037e856f44acbcc3854b9aaece0a4c36f4b1ca12fc34a1fa9635e3c5509abbbb` |
| boxedwine.html | `e948d6f905189bb8d5fe956a4cf1fb5ab802a3123ca9c7c61da76c9c47d8e466` |
| boxedwine.css | `6712a644ebf887ce353059bb5e4666ad538adfb711ed841ab357eddb87d9553b` |
| fsfs.js | `9e3f5c51455614bae2e7cf71a738bef74d7213be6bc57c39e9855878ef521ad0` |

Automated run in the embedded Chromium 156:

| Check | Result |
| --- | --- |
| Notepad launches | Pass; JIT active, about 212 MIPS idle |
| System Shock 2 demo: boot, intro, menus, 3D level | Pass |
| Keyboard movement in the level | Pass |
| Audio backend | AudioWorklet active (11025 Hz stereo); sound not judged |
| Mouse capture after the 3D switch | Not testable: pointer lock needs a real gesture |
| Emulated speed | 600 to 950 MIPS in menus and play, about 40 while levels load |

Manual run, 2026-12-19: mouse capture and mouse-look in 3D passed. Upstream's test page has no fullscreen button and showed two cursors when the mouse was not captured; both were handled in the player page. Sound, MIPS and the browser used were not written down for this run; those checks are superseded by the per-game table above.

## Phase 2: shortlist (2026-12-19)

Automated smoke runs in the embedded Chromium through upstream's page; mouse capture and sound not checked.

| Game | Year, API | Package | Time to menu | Reached play | Emulated speed | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Max Payne demo | 2001, D3D8 | 136 MB | about 25 s to launcher, 10 s to menu | Yes | about 1,300 MIPS | Best graphics of the set |
| Need for Speed: Hot Pursuit 2 demo | 2002, OpenGL path | 377 MB | about 100 s | No; automated input not registered | about 1,430 MIPS in menu | Later removed ([decision 17](decisions/17-catalogue.md)) |
| Half-Life: Uplink | 1999, software renderer | 52 MB | about 40 s | Yes | about 1,650 MIPS | Most responsive |
| OpenArena 0.8.8 | 2008, OpenGL | 420 MB repack | never: black screen for over 2 min | No | about 720 MIPS, nothing drawn | Parked |

| File | Size | SHA-256 |
| --- | --- | --- |
| `MaxPayneDemo.zip` | 136,027,034 | `1b5ac32661c3c061a93ce34874bf54569ac35e6056e9406d9ed891374d4f7461` |
| `web-halflife-v56-r3.zip` | 51,827,571 | `0c01f41af9dc72ac4026488465a0d736882922de08eb96efe3c54ec87b28e784` |
| `web-nfshp2-v56-r3.zip` | 377,095,959 | `43cf41d4a7e064350212d260d79402b5d282531c916b096a718044c77f038662` |
| `openarena-0.8.8.zip` (SourceForge) | 425,189,255 | `5a8faf7f5b51f351b0a1618c06b6b98a5f1a6758f1d39818de2c87df2a0bac4a` |

Observations that shaped later work: large packages were read with no progress shown (Need for Speed sat at 0 MIPS for about 60 s), which led to the stage loader; DirectInput games need mouse capture for menu clicks; synthetic key presses must be held for at least one frame.

## Phase 5: first site (2026-12-19)

| Check | Result |
| --- | --- |
| Max Payne at the menu, running | 105% CPU, 1.68 GB |
| Same, tab hidden and paused | 4.7% CPU, a 95% drop |
| Max Payne, start to menu, automated Enter on the launcher | about 45 s (local files) |
| Half-Life, start to menu | about 30 s |
| Need for Speed, start to title | about 40 s |
| 353 MB download from localhost | about 3 s |

Findings: the engine opens audio only after a click in its own frame; synthetic key events reach games (the basis for controller support); a hidden tab throttles engine boot heavily (Half-Life about 160 MIPS while hidden).

## JIT cache experiment (2026-12-19)

Half-Life: Uplink, "Start Windows" to ready on the local server with packages installed, Chrome; main-thread busy time from Chrome's TaskDuration over the start plus 20 s.

| | Start (s) | Main thread busy (s) |
| --- | --- | --- |
| No cache | 18.8, 19.5, 16.6 | 36.5 |
| Recorded cache (26,486 blocks, 36 MB) | 19.3, 18.8, 19.6 | 39.3 |

No gain, so no cache ships ([decision 16](decisions/16-no-jit-cache.md)).

## Library features click-through (2026-12-19)

Embedded Chromium at 1440 x 900: Installed filter shows its empty state; the game page measured 2 MB of saves from earlier runs; Manage with "Saves and settings" ticked showed "Frees 2 MB" and deleted both save databases; play time recorded 29,468 ms and 1 session after about a minute of Half-Life, and the library moved Half-Life first (the library then sorted by last played; it now lists games best first). Stored packages, Check files on a stored package, "Update available" and runtime removal need a browser with a service worker. The browser tests in CI cover stored packages through cold, interrupted and warm starts (`e2e/smoke.spec.ts`, `e2e/packages.spec.ts`) and saves (`e2e/saves.spec.ts`).
