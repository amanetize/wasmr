# Phase 1 record: reproduce upstream

Date: 2026-12-19. Status: reference reaches gameplay in the in-app Chromium. Manual checks in Chrome and Brave are still pending.

## Build

| Item | Value |
| --- | --- |
| Source | Boxedwine `c2136e3aa99d24b936f889d1afaa554b1453f2c5`, working tree clean (no changes) |
| Toolchain | Emscripten 5.0.7 (see phase0.md) |
| Command | `source ~/emsdk/emsdk_env.sh && cd vendor/boxedwine/project/emscripten && make -j8 jit` |
| Result | Success, 61 s wall time on a clean build; Emscripten also fetched its zlib and SDL 2.32.10 ports. Log: `records/build-jit.log` |
| Output | `vendor/boxedwine/project/emscripten/Build/Jit/` (wasm 4.46 MB) |
| Also built | `multiThreadedJit`, for comparison in Phase 2: success, wasm SHA-256 `f96a55b145107a2a38f1a0a9d431c10a29cfd7eba7dff213b6e6eed829313f81`. Log: `records/build-multiThreadedJit.log` |

## Inputs

| File | Source | Size | SHA-256 |
| --- | --- | --- | --- |
| `runtime/filesystems/TinyCore15Wine11.0.zip` | https://boxedwine.org/v2/66/TinyCore15Wine11.0.zip | 216,597,433 | `68295d1f0f4ca5c6f4005027d91025c54afb04979be597ef1d3fccdf2fce462e` |
| `games/reference/SystemShock2Demo-r3.zip` | https://boxedwine.org/builds/demos/apps/SystemShock2Demo-r3.zip | 72,871,342 | `c51b6850882a2cb53bce901b9bfed8da020716ed91829885aee8f71471edeec5` |

The reference demo is for local testing only and is never hosted.

## Runtime output (jit)

| File | SHA-256 |
| --- | --- |
| boxedwine.wasm | `548e82b13740ab587381c9bb81abcb2cb7eac32d9fe1eb3719da84935c49f814` |
| boxedwine.js | `aae363e3d1bb4ee55da1b1fa3b36eec40290f58bf13ced4f7ac589f7e02902f8` |
| boxedwine-shell.js | `037e856f44acbcc3854b9aaece0a4c36f4b1ca12fc34a1fa9635e3c5509abbbb` |
| boxedwine.html | `e948d6f905189bb8d5fe956a4cf1fb5ab802a3123ca9c7c61da76c9c47d8e466` |
| boxedwine.css | `6712a644ebf887ce353059bb5e4666ad538adfb711ed841ab357eddb87d9553b` |
| fsfs.js | `9e3f5c51455614bae2e7cf71a738bef74d7213be6bc57c39e9855878ef521ad0` |

## How to run

```bash
scripts/serve-upstream.sh jit 8000
```

This builds `runtime/serve/jit/` from symlinks (build output, the Wine ZIP as `boxedwine.zip`, and the reference ZIPs) and starts upstream's `server.mjs`, which sends the COOP/COEP headers.

- Notepad: http://127.0.0.1:8000/boxedwine.html?p=notepad
- System Shock 2 demo: http://127.0.0.1:8000/boxedwine.html?overlay=SystemShock2Demo-r3.zip&p=c%3A%2Fsystem-shock2-demo.bat&resolution=640x480&bpp=32&auto=true&wine-override=nomono

The demo parameters come from upstream's `tools/jenkins/demos.example.json`. That recipe names the compact web filesystem as its root; we used the complete filesystem, which is a superset.

## Results: Claude in-app browser (Chromium 156, ANGLE Metal on an Apple M4, crossOriginIsolated = true)

| Check | Result |
| --- | --- |
| Notepad launches | Pass. Window renders and the WASM JIT is active (about 212 MIPS while idle). |
| SS2 demo boots, intro video plays | Pass |
| Main menu, New Game, difficulty, Start Game | Pass |
| Audio backend | AudioWorklet active (11025 Hz stereo). Whether it sounds right was not checked here. |
| Change to 3D renderer and entering the level | Pass. The level renders. |
| Keyboard movement in the level | Pass. The view changed after W and D presses. |
| Mouse capture and mouse-look after the 3D change | Not tested: pointer lock needs a real user gesture. |
| CPU speed | 600–950 MIPS during menus and gameplay, briefly dropping to about 40 MIPS while levels load. |

Harmless console noise: winebth driver, libvulkan, GStreamer plugins, and quartz `avi_decompressor` sample warnings.

## Manual checks still needed (Chrome 159 and Brave Nightly 160)

Start the server, then open the SS2 URL above in each browser. Leave the console visible.

1. Intro plays with sound. Escape skips it.
2. New Game, then Normal, then Start Game. Escape skips the cutscene, then Continue twice.
3. Tick "Lock/hide mouse pointer" and click the game.
4. In the level, mouse-look works both horizontally and vertically, and W/A/S/D moves.
5. Escape releases capture; clicking the game captures it again and mouse-look still works.
6. Open and click through the pause menu (Escape).
7. Sound plays during gameplay.
8. Note the MIPS figure in the tab title during gameplay, and any errors.

Phase 1 is complete when every step passes in both browsers.

## Manual results (user, 2026-12-19)

| Check | Result |
| --- | --- |
| Mouse capture and mouse-look in 3D | Pass |
| Fullscreen | Not available. Upstream's test page has no fullscreen button; the game runs in a fixed 640x480 canvas. Handled in Phase 5. |
| Cursor when not captured | Problem: the Mac cursor and the game's cursor both show. |
| "Lock/hide mouse pointer" box stays ticked after Escape | Expected. It is a preference on upstream's test page, not a status indicator. |

Which browser the user tested in, sound, and MIPS were not reported; they are still open for Phase 1.

### Cause of the double cursor

`boxedwine-shell.js` `startEmulator()` sets `Config.disableHideCursor = true` when the box is unticked at launch. With `auto=true` the game launches before the box can be ticked, so Boxedwine never hides the Mac cursor over the game. Pointer lock hides it only while the mouse is captured.

Proposed fix, in our own page (Phase 5): tick the box before launch, through the integration layer and without engine changes. This is not yet verified.
