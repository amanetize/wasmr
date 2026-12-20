# Architecture

wasmr is a static site. There is no server code: Cloudflare Pages serves files, and everything else runs in the visitor's browser.

## What runs where

| Boxedwine and Wine provide | This repository builds |
| --- | --- |
| The x86 CPU emulator and its JIT, which turns x86 code into WebAssembly as the game runs | Game packages split into 16 MiB pieces, each checked by SHA-256, with a manifest |
| A small Linux (Tiny Core 15) with Wine 11, which runs the Windows program | The service worker and caches that store the engine and games in the browser |
| Browser bridges for graphics (WebGL), sound (AudioWorklet), input and file storage (IndexedDB) | The player page: download, join, start, loading stages, pause, mute, fullscreen, mouse capture |
| The engine page (`boxedwine.html` and its shell script) | The engine page guard, added at staging, so the engine runs only inside the player |
| | Controller support (Gamepad API mapped to each game's keys) and remapping |
| | Saves export, import and full backup |
| | The library, game, Storage and About pages, and the device check |
| | Game profiles, packaging scripts, browser and unit tests, and the CI that verifies, scans and deploys every file |

The engine build in `engine/jit/` is upstream Boxedwine at commit `c2136e3a` with no source changes ([decision 01](decisions/01-upstream-engine.md)).

## Components

```mermaid
flowchart LR
  subgraph Browser
    pages["Site pages<br/>library, game, Storage, About"]
    player["Player<br/>/play"]
    subgraph engineFrame["Engine page (same-origin iframe)"]
      guard["guard.js"]
      glstream["gl-stream.js"]
      engine["Boxedwine shell + boxedwine.wasm"]
    end
    sw["Service worker"]
    caches[("Cache Storage<br/>wasmr-games, wasmr-games-pieces,<br/>wasmr-engine-*")]
    idb[("IndexedDB<br/>saves, one database per game")]
  end
  subgraph Pages["Cloudflare Pages (wasmr.pages.dev)"]
    static["HTML, JS, CSS, images"]
    enginefiles["/engine/*"]
    pieces["/packages/ pieces + manifest"]
  end
  subgraph CI["GitHub Actions"]
    release[("game-files release")]
    build["build job, no secrets<br/>lint, types, unit tests,<br/>download + SHA-256 check"]
    scan["malware scan (ClamAV)"]
    stage["browser tests, stage,<br/>limit and checksum check"]
    windows["windows job, no secrets<br/>stage, browser tests<br/>in Chrome and Edge"]
    deploy["deploy job<br/>Wrangler only, token"]
  end

  pages -->|Play| player
  player -->|download 3 pieces at a time, check SHA-256| pieces
  player -->|join pieces| caches
  player -->|frame with settings| guard
  guard -->|allowed settings only| engine
  glstream -->|streamed buffer writes| engine
  engine -->|requests engine and game files| sw
  sw --> caches
  sw -->|engine files on first use| enginefiles
  engine --> idb
  pages --> static
  release -->|game files| build
  build --> scan
  scan -->|clean| stage
  stage -->|staged site| deploy
  release -->|game files| windows
  windows --> deploy
  deploy --> Pages
```

## From a link to a running game

1. A visitor opens `https://wasmr.pages.dev/game?game=supertuxkart` or the library and presses Play. The device check has already run a short benchmark in a Web Worker and compared the result, RAM, WebGL 2 and storage with the game's `requirements`.
2. `/play` reads the game's profile (built into the bundle from `profiles/<id>.json`) and the runtime entry (`web/src/runtime.json`).
3. For the Windows runtime and the game, `web/src/packages.ts` fetches the manifest, downloads pieces three at a time, checks each against its SHA-256, retries a failed piece up to three times, and keeps finished pieces in `wasmr-games-pieces`, so an interrupted download resumes. It then joins them into one file in `wasmr-games`. The runtime is shared by every game and downloads once.
4. The player opens the engine page in a same-origin iframe with the game's launch settings. `guard.js` runs first: it stops the page unless `/play` framed it, drops every setting the player does not send, and checks each setting against a strict pattern ([decision 07](decisions/07-engine-guard.md)). `gl-stream.js` runs next: it gives a streamed graphics buffer fresh memory when the game's writes wrap to its start, so the browser doesn't wait on the graphics card ([decision 26](decisions/26-streaming-buffers.md)).
5. The engine asks for `boxedwine.zip` and the game file. The service worker answers from Cache Storage. Engine files live in `wasmr-engine-<hash of their content>`, so a new engine build replaces them.
6. The player watches the engine log for the profile's `ready` line, then lifts the loader. The first press in the game frame starts sound and, if the game hides its cursor, captures the mouse ([decision 21](decisions/21-no-click-to-play.md)).
7. While the game runs, the engine stores the game's files in IndexedDB, one database per game. The game page exports them as a file and imports them back. The player pauses quietly after 30 s hidden or 5 minutes idle and carries on when the player comes back ([decision 08](decisions/08-pause-and-idle.md)), and the controller bridge turns gamepad input into the game's keys.

## Profiles

One JSON file per game in `profiles/` holds everything game-specific: title and credits, box and key art, accent colour, package file with size, SHA-256 and source, launch program, arguments and resolution, the log line that means "ready", controls, controller layout, requirements and shelf order. The player and pages are generic; adding a game means adding a package and a profile.

## Hosting

`web/public/_headers` is the single source of response headers, and the local server (`scripts/static-server.mjs`) reads the same file. It sets cross-origin isolation (COOP `same-origin`, COEP `require-corp`, CORP `same-origin`), HSTS, `nosniff`, a referrer policy, a narrow `Permissions-Policy`, and two Content Security Policies: a strict one for the site and one for `/engine/*` that allows `'wasm-unsafe-eval'` and the engine's ten inline handlers by hash ([decision 14](decisions/14-content-security-policy.md)). Pieces are cached for a year as immutable; HTML and the service worker revalidate.

## CI and deploy

`.github/workflows/deploy.yml` runs on every push to `main`, on pull requests and weekly ([decision 04](decisions/04-ci-and-deploy.md)):

1. **build** (no secrets): install with `npm ci --ignore-scripts`; lint, types and unit tests; download each game file from the `game-files` release or its source and check size and SHA-256 ([decision 05](decisions/05-game-files-outside-git.md)); scan the files with ClamAV, inside archives, with fresh signatures (skipped when the same file hashes already have a recorded clean scan; the weekly run always scans); run the browser tests in installed Chrome; stage the site; check Pages' limits and the engine checksums (`scripts/check-deploy.mjs`).
2. **windows** (no secrets): stage the same site on a Windows runner and run the page, start, save and controller browser tests in installed Chrome and Edge.
3. **deploy** (`main` only, environment `production`, after both jobs pass): download the staged site, install Wrangler from `tools/deploy` without install scripts, deploy, and delete all but the 3 newest deployments.

Other workflows: `security.yml` (Semgrep on every push and pull request, TruffleHog over the git history), `zap.yml` (a weekly passive OWASP ZAP scan of the live site), and `game-packages.yml` (builds the trimmed SuperTuxKart package and publishes it to the release from `main`).
