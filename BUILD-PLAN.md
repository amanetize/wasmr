# wasmr build plan

Companion to [browser-game-runtime-plan.md](browser-game-runtime-plan.md), which holds the research and its evidence. This file is the working build plan. It is ordered by phase; there are no dates.

## What we are building

A free, hosted website. Someone opens a shared link, clicks Play, and plays an original Windows game in their browser. Nothing is installed and no file is chosen. The game runs on the visitor's own computer through Boxedwine (WebAssembly). Its files stream into the browser on first visit and are cached for later visits.

## Decisions

| Topic | Decision |
| --- | --- |
| Runtime | Upstream Boxedwine, latest master commit with browser JIT, pinned. 26R1 is the fallback if master fails. Core is not modified. |
| Toolchain | emsdk pinned to Emscripten 5.0.7, installed at `~/emsdk` (not Homebrew). |
| Repository | `git init` in `wasmr`. Upstream cloned into `vendor/boxedwine` at a pinned commit. |
| Test browsers | Google Chrome and Brave Nightly (the installed Brave) on this Mac (arm64, 16 GB). |
| Reference workload | Upstream's System Shock 2 demo check, used locally only and never hosted. |
| First public game | Chosen in Phase 2 from a tested shortlist (OpenArena is the free-licence baseline), with the unchanged 32-bit Windows executable. |
| Download size | Not a constraint. Choose games for quality, not size, and ship complete games rather than trimmed ones. Chunking exists only for the 25 MiB per-file limit. |
| Visitor experience | Check the device before play, show its specs against each game's requirements, let the visitor pick from the games that fit, and show live stats while loading and playing. |
| Resource use | User's choices (2026-12-19): pause 30 s after the tab is hidden; after 5 minutes idle, pause with "Still playing?" and never unload automatically; cap frame rate per game. Measured: running 105% CPU, paused 4.7%. Details in Phase 5, "Resource management". |
| Start and storage | User's choices (2026-12-19): the game boots by itself after download, then "Click to play". Games stay stored in the browser, with a "Remove from this device" button in the library. |
| Gameplay checks | Launch and save checks are automated. Feel, mouse capture and sound are checked by hand from a checklist for each run. |
| Hosting | Cloudflare Pages free plan at `<name>.pages.dev`: unlimited static bandwidth, files of 25 MiB or less, 20,000 files, COOP/COEP set via `_headers`. |
| Large files | Game packages are split into chunks of 25 MiB or less, listed in a manifest with checksums. |
| Overflow | Cloudflare R2 (10 GB free, no egress fees) plus a custom domain, only if packages outgrow Pages. |
| Supported visitors | Desktop Chrome, Brave or Edge, keyboard and mouse, about 8 GB RAM. Phones, tablets, Safari and Firefox are out of scope at first. |

## Folder layout

```text
wasmr/
  BUILD-PLAN.md
  browser-game-runtime-plan.md
  vendor/boxedwine/        upstream source, pinned, unmodified
  runtime/                 built engine output + matching Wine filesystem
  games/<id>/              original game files (not committed if large)
  packages/<id>/           chunked packages + manifest.json
  profiles/<id>.json       launch profile: exe, working dir, args, JIT mode, settings
  web/                     Vite + TypeScript site
  scripts/                 build, package, chunk, verify, deploy
  records/                 versions, checksums, test results per phase
```

## Phases

### Phase 0: Setup

- Initialise git with a `.gitignore` for build output, large game files and packages.
- Install emsdk 5.0.7 and record `emcc --version`.
- Clone Boxedwine, pin the commit and record it.
- Note the free disk space before and after. About 46 GB is free now; the build needs roughly 10 GB.

**Done when** emcc works and the pinned source is in `vendor/boxedwine`.

### Phase 1: Reproduce upstream

- Build the browser runtime with upstream's own instructions and no core changes.
- Get the matching Wine filesystem. The docs reference Wine 11, revision 66; confirm against the pinned commit.
- Serve with upstream's local server, including COOP/COEP.
- Run the System Shock 2 demo check in Chrome and Brave: reach gameplay and confirm mouse capture after the renderer switches.
- Write `records/phase1.md`: commit, emcc version, filesystem revision, checksums and launch config.

**Done when** the reference runs in both browsers from a repeatable setup.

### Phase 2: Choose the first game and prove compatibility

The System Shock 2 demo was only upstream's test workload, not our game. Before committing to one title:

- Shortlist about 3–4 candidates and test each locally: OpenArena, plus the best-looking demos from upstream's tested list (for example Max Payne, Need for Speed: Hot Pursuit 2, Half-Life: Uplink, Descent 3).
- Score each candidate on graphics, how much there is to do, smoothness (MIPS and frame rate), and licence. Download size is recorded but does not count against a game.
- Record each candidate's measured needs (MIPS, memory, WebGL features, storage) as the basis for its requirements in Phase 5.
- Personal project: pick on quality. Shortlist: Max Payne Demo (2001, D3D8), Need for Speed: Hot Pursuit 2 (2002, OpenGL), Half-Life: Uplink (1999), and OpenArena (free-licence baseline). Upstream already runs Descent 3 and NFS HP2 through its OpenGL path in the browser, which lowers the OpenGL risk.
- Before the link goes public (Phase 6): a public URL is redistribution even for a personal project. Record each chosen game's licence terms in `records/`. If a game's terms don't allow redistribution, keep the site private with Cloudflare Access (free plan) instead of an open link.
- Continue below with the chosen game. Steps are written for OpenArena; adapt them for another title.

- Download the official OpenArena release. Confirm the executable is 32-bit and list its DLLs and data.
- Build `profiles/openarena.json` with upstream launch mechanisms.
- Main risk: OpenArena renders through fixed-function OpenGL, which in the browser must map to WebGL. Test this first.
- Compare `jit` with `multiThreadedJit`.
- Enter a bot match and check rendering, movement, mouse capture, sound and restart.
- Record startup time, package size, memory use and frame rate in `records/phase2.md`.
- If it fails, classify the cause: packaging, configuration, missing dependency or runtime. Try documented configuration first. If a real fix needs core changes, pick a different freely distributable game, preferably Direct3D 8/9.

**Done when** a bot match is playable in both browsers. A menu alone does not count.

### Phase 3: Packaging and loading

- Package the complete game; do not trim it.
- Write `scripts/package`: game files to package, split into chunks of 25 MiB or less, with `manifest.json` (chunk names, sizes, SHA-256).
- Loader: fetch chunks with progress, verify checksums, reassemble, hand the result to the runtime. If upstream already supports lazy or range loading, use that instead.
- Cache downloaded packages in the browser so repeat visits skip the network.
- Version engine, Wine filesystem and game packages together so a cached old engine never meets a new package.

**Done when** the game starts from chunked files on a local static server. Test cold cache, warm cache and an interrupted download.

### Phase 4: Saves and settings

- Use upstream's IndexedDB persistence.
- Give each game its own writable storage.
- Add export and import of saves as a downloadable backup file.
- Check that settings survive closing and reopening the browser, and that restoring a backup works.

**Done when** saves persist in both browsers and one game's saves never touch another's.

### Phase 5: Website

- Build the Vite + TypeScript site in `web/`, keeping generated engine files and paths unchanged.
- Game page with Play, a loading bar showing MB and percentage, fullscreen, restart and save export/import.
- Fullscreen: a button that enters browser fullscreen and scales the game canvas to fit while keeping its aspect ratio. Upstream's test page has no button for this.
- Mouse: tick upstream's lock option before launch, so only the game's own cursor shows (found in Phase 1 testing). Replace the checkbox with a status hint: "Click to capture mouse · Esc to release".
- Startup screen: cover the game canvas with a loader that names each stage (Downloading → Starting Windows → Starting game) until the game draws its first real frame. Phase 1 testing showed a blank blue screen (the Wine desktop), a black screen while the JIT warms up, and occasional glitch lines, all with no feedback.
- Controller: map the browser Gamepad API to keyboard and mouse input in our page, with a button layout per game in its profile. Upstream has no gamepad support; it is on their roadmap. Keyboard and mouse stay the default. Test with a real controller in Chrome and Brave.

**Device check and game picker**

- Each game profile lists minimum and recommended requirements, taken from Phase 2 measurements: emulated speed (MIPS), memory, WebGL 2 features, storage space and download size.
- Before showing games, the page checks what the browser can report:
  - Browser and version, plus the required features: Wasm exceptions (exnref), WebGL 2, cross-origin isolation (SharedArrayBuffer) and AudioWorklet.
  - CPU threads (`hardwareConcurrency`).
  - Memory (`deviceMemory`; Chromium only, rounded and capped at 8 GB).
  - GPU name, from the WebGL renderer string.
  - Free browser storage (`navigator.storage.estimate()`).
  - Connection speed: a short measured download, since `navigator.connection` is a rough Chromium-only hint.
  - A 2–3 second CPU benchmark that predicts emulator speed. Raw specs predict it poorly, so this is the key number.
- The specs panel shows each item with a pass, warning or fail mark against the selected game, and an estimated download time.
- The game list marks each game Ready, May run slowly, or Not supported. The visitor picks the game. Not supported is disabled and explains which requirement failed. May run slowly can still be played after a warning.
- Ask for persistent storage (`navigator.storage.persist()`) before a large download, so the browser does not evict the cached game.
- Browsers expose only coarse or rounded values. Treat the result as guidance, not a guarantee, and say so on the page.

**Live stats panel**

- Visible before and during loading: device specs with their marks, download progress (MB, speed, time left), and the current stage.
- During play, a small overlay that can be toggled on and off shows emulator speed (MIPS, from the runtime's own reporting), frame rate, Wasm memory in use, and whether the mouse is captured.
- If performance falls below the game's minimum for a sustained period, show a hint (for example to close other tabs or use a lower resolution) instead of failing silently.

**Resource management (required, not optional)**

Measured problem (2026-12-19): the SS2 demo sat untouched for about an hour in a hidden browser pane and still used 73% CPU, 23% on the GPU process and 2.7 GB of memory. After the tab closed, the GPU process dropped to 4%.

Causes:
- The browser keeps running it. Boxedwine's loop is not driven by `requestAnimationFrame`, so the browser does not pause it when the tab is hidden. In `source/sdl/emscripten/mainloop.cpp` it yields with `EM_TIMING_SETIMMEDIATE`, a message-based callback, whenever the guest has work, and with `setTimeout` only when every guest thread sleeps.
- The game never sleeps. Games of this era redraw as fast as they can, even in menus and on pause, so the guest always has work.
- Emulation multiplies the cost. Each guest instruction costs several host instructions, so "always busy" means about one full CPU core plus the GPU.

What games normally do, and our version of each:

| Practice | Common engines and platforms | Ours |
| --- | --- | --- |
| Pause or throttle when unfocused or minimised | Unity's `runInBackground` off; Unreal's `t.IdleWhenNotForeground`; mobile apps pause on `onPause` / `willResignActive`; consoles suspend the game | Tab hidden or window blurred: call `Module.pauseMainLoop()` and suspend the audio context. Resume on return. Both builds already export `pauseMainLoop`/`resumeMainLoop`, so no engine change is needed. |
| Cap frame rate, especially in menus | vsync or FPS limiter settings; the 2021 New World uncapped-menu incident made menu caps standard | Set each game's own frame cap in its profile (for example OpenArena `com_maxfps 60`). If a game has none, consider a small engine patch that idles after a frame is presented until the next 60 Hz tick. |
| Idle timeout | AFK detection, screen dimming | No input for 5 minutes while visible: pause with a "Still playing?" overlay. After 15 minutes: stop the emulator to free memory. Saves persist through Phase 4, and Resume restarts. |
| Respect power state | Lower settings on battery | When the Battery API or a low frame rate shows strain, suggest the lower-cost mode (lower resolution, single-threaded build). |

Checks for this phase, measured with `top` on the browser's renderer and GPU processes in Chrome and Brave:
- Playing: record the baseline.
- Pause menu with the frame cap on: at least 50% lower than uncapped.
- Tab hidden: under 5% CPU within 2 seconds.
- Idle timeout: the emulator stops and its memory is released.
- After resume: the game continues correctly. Check for time jumps, such as guest timers catching up all at once, and audio desync.

Open questions to verify:
- In `multiThreadedJit`, guest threads run in workers. Whether `pauseMainLoop` stops them is unverified; if not, the multithreaded build needs another pause route.
- Whether games tolerate the wall-clock jump after a long pause.
- Clear error messages: unsupported browser, mobile device, too little memory, failed download, and the engine crashing.
- A small catalogue page listing games, with credits and licence/source links.
- Test in a fresh browser profile with nothing cached.

**Done when** a fresh visitor can go from the page to gameplay without choosing a file or installing anything.

### Phase 6: Deploy and share

- Create a Cloudflare Pages project, deployed from `scripts/deploy` with the Wrangler CLI.
- In `_headers`: COOP/COEP, the `application/wasm` content type, and long-cache headers on versioned files.
- Check that every deployed file is 25 MiB or less and the total file count is under 20,000.
- From the `pages.dev` URL, test cold load, repeat load, an interrupted load, gameplay and save restore in Chrome and Brave.
- Test the shared link from another computer or network if possible.
- Publish notices, source links and compatibility results on the site.

**Done when** the public link works the way it did locally and can be shared.

### Phase 7: Second game

- Choose a second compatible, freely distributable 32-bit Windows game.
- Add only a package and a profile, with no runtime or site changes beyond the catalogue entry.
- Confirm both games share one runtime version and keep separate saves.

**Done when** both games play from the same site with independent saves.

## Working method (the owner's choice, 2026-12-19)

The rest of the work runs as three loops, one at a time: **UI**, then **frontend**, then **backend**. Each loop: research best practice, audit the project against it, ask the owner to decide where more than one standard option exists, then fix and verify. Decisions go into `DESIGN.md` (UI) or this plan (frontend and backend), so later work stays consistent.

- UI loop: audit 001 done (`anti-slop/audit-001-2026-12-19.md`). Library features researched (`records/research-library-features.md`) and decided (DESIGN.md, "Library features"). Built 2026-12-19: game page (`game.html`), Manage dialog, Storage page (`storage.html`), play-time tracking, recently-played shelf with All/Installed filters. See `records/library-features-v1.md`.
- Frontend loop: audit 003 (`anti-slop/audit-003-frontend-2026-12-19.md`). The owner's choices (2026-12-19): **AVIF with WebP fallback** for resized images; **prompt to reload** when a new version is deployed (never interrupting a running game); **Playwright smoke tests plus Vitest unit tests**; **Biome** for lint and format. Fixes applied, with library 100, game 98 and Storage 98 on Lighthouse mobile; see the audit's follow-up.
- Backend loop (hosting, headers, caching, storage, deploy): to do.

## Web development checklist

Sources: the [Front-End Checklist](https://github.com/thedaviddias/Front-End-Checklist), the [web.dev PWA checklist](https://web.dev/articles/pwa-checklist) and [MDN PWA best practices](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices), adapted to this site.

Status: ✅ done (2026-12-19), 🟡 partly done, ⬜ to do. Where more than one standard approach exists, the user chooses (see memory).

**Document head and identity**
- ✅ `lang`, `charset`, viewport, a unique `<title>` per page (the play page uses the game's name), meta description
- ✅ Favicon as SVG plus a 32 px PNG, a 180 px `apple-touch-icon`, `theme-color`, `color-scheme`
- ✅ Web app manifest: name, short_name, start_url, scope, display, colours, 192 and 512 px icons, a maskable icon
- ✅ Social link previews: Open Graph title, description and image; a Twitter large-image card
- ✅ Link preview: designed 1200×630 card (`scripts/make-og-image.mjs`), absolute URLs, `og:image` size and alt
- ✅ Canonical URLs on every page; per-game canonical and title set by the game page
- ✅ `robots.txt` (the engine and play pages are not indexed); `noindex` on the play and 404 pages
- ✅ `sitemap.xml` generated at build from the profiles; listed in `robots.txt`

**Pages and states**
- ✅ Library page (hero, game grid, device panel), play page, and a custom 404 page
- ✅ Loading state with named stages, progress in MB, speed and time left; error states written in plain language with Retry and Back
- ✅ `noscript` message
- ✅ Offline storage unavailable (private window, embedded browser): the game still plays, with a notice that it won't be kept
- ✅ "Update available · Reload" prompt and offline page
- ✅ About page (`/about`): privacy, licences (wasmr, Boxedwine, Wine, Tiny Core, font) and per-game credits

**Accessibility (WCAG 2.1 AA)**
- ✅ Skip link, landmarks (header, nav, main, footer), one `h1` per page, buttons for actions and links for navigation
- ✅ Visible `:focus-visible` rings; the device panel is a native `<dialog>` (focus trap, Esc to close)
- ✅ Text contrast of at least 4.5:1 (game accent colours were adjusted to pass with white text)
- ✅ `prefers-reduced-motion` respected; icon buttons have `aria-label`; live regions for loading status
- ✅ Lighthouse accessibility 100 on all pages; keyboard-tested tile rail

**Responsive and input**
- ✅ Fluid layout (hero stacks under 860 px; the grid uses auto-fill)
- ✅ Fullscreen; the play bar auto-hides while the mouse is captured
- ✅ Controller support: per-game default mappings in the profiles, remapping on the game page (saved in the browser), right stick drives the engine's relative mouse; tested with a simulated pad (not yet with a physical one)

**Performance**
- ✅ Vite build with hashed asset names, cached for a year as immutable; HTML and `sw.js` with `no-cache`
- ✅ Lazy-loaded card images with width and height set (no layout shift)
- ✅ Image optimisation: AVIF with WebP fallback at responsive widths (`scripts/build-images.sh`, `src/images.ts`)
- ✅ Performance budget: JS about 18 KB gzip in total; LCP 1.7–1.8 s and TBT 0 ms on Lighthouse mobile
- ✅ Compression verified live: Brotli on HTML, JS, JSON and `.wasm` (engine 4.46 MB to 1.16 MB)

**Packaging, caching and versioning**
- ✅ Service worker serving engine files and packages from Cache Storage, versioned by `CACHE_VERSION` (engine commit plus filesystem revision); old caches are deleted on activation
- ✅ Packages downloaded with progress into the cache; `navigator.storage.persist()` requested
- ✅ Packages split into 16 MiB pieces with a SHA-256 manifest (Phase 3); a partial download resumes
- ✅ Not needed: packages download as 16 MiB pieces and are joined on disk-backed Blobs

**Security and headers**
- ✅ COOP `same-origin`, COEP `require-corp`, CORP `same-origin`, `X-Content-Type-Options: nosniff` and `Referrer-Policy` (local `scripts/static-server.mjs` mirrors production)
- ✅ Content Security Policy (strict site policy; engine policy with `wasm-unsafe-eval` and hashed handlers) and `Permissions-Policy`
- ✅ `_headers` is the single source; the local server reads it and mirrors Pages' clean URLs and defaults
- ✅ No third-party scripts, trackers or cookies

**Privacy and legal**
- ✅ Nothing leaves the browser: device checks and saves stay local
- ✅ Privacy note and licence notices on the About page

**Quality and operations**
- ✅ TypeScript in strict mode; the build fails on type errors
- ✅ Biome lint and format; Vitest units (17); Playwright smoke tests (8) in installed Chrome
- ✅ Error reports via Sentry (owner's choice), live since 2026-12-19: EU region, errors only, IP storage off; a test error from wasmr.pages.dev arrived with no user, IP or cookie data
- ✅ Deploy pipeline: checks, malware scan, browser tests (cold, interrupted, warm), limit check, last 3 deployments kept for rollback

## Later, not in scope now

R2 and a custom domain; Firefox, Safari and mobile; 64-bit games; multiplayer; uploading your own EXE; a js-dos backend for DOS and Win9x titles.

## Open risks

- OpenArena's OpenGL rendering may not work in the browser build (Phase 2).
- The first load may be slow even after trimming (Phase 3).
- Upstream master may not build or run cleanly; the fallback is 26R1, without browser JIT (Phase 1).
- Disk space is tight at about 46 GB free.
- Graphics ceiling: the emulated CPU runs at about 600–950 MIPS (roughly a 1999–2002 PC), so the best targets are games from about 1999–2006 (DirectX 8/9 era). Modern-looking games are not realistic with this engine.
- Glitch lines at startup (Phase 1, not yet reproduced or captured). Watch for them in Phase 2 and record which renderer and transition they appear in.
- Controller input made from synthetic browser events is unverified until tested.

- **Simpler games (2026-12-20):** owner's choice: keep Half-Life and Max Payne, grey out Need for Speed as "Coming soon", and add nine games from Boxedwine's tested demos: Caesar III, Outpost 2, Norse by Norse West, Monster Truck Madness, Castle of the Winds, Creep Night and Space Cadet pinball, Pac-Man and SkiFree. All nine reach "Click to play" through the real loader in 10–14 s, using the engine's "Showing Window" log line as the ready signal. Library sorted richest to simplest. The player now follows the game's own cursor for mouse capture (Need for Speed never captures), and fullscreen no longer brings up a prompt. Age of Empires was tried and fails (DirectDraw error).
- **Remaining items (2026-12-19):** save export/import per game and as a full backup (Phase 4); controller defaults plus remapping; About page; link-preview card, canonical URLs and sitemap; Sentry error reports (off until a DSN is set); ZAP findings triaged in `.github/zap-rules.tsv`; HSTS.
- **Security audit 001 (2026-12-19):** `records/security-audit-001.md`. Separate-verifier audit. 8 findings confirmed (1 medium, 4 low, 3 informational), 7 rejected, 3 new informational notes. All fixed. Added Semgrep and TruffleHog on every PR and push, a weekly OWASP ZAP baseline of the live site, and a ClamAV scan of game files on every deploy.
- **Backend loop (2026-12-19):** audit `anti-slop/audit-004-backend-2026-12-19.md`. Done: `_headers` as the single header source (the local server reads it), enforced CSP (strict site policy; engine policy with `'wasm-unsafe-eval'` and hashed inline handlers), and a security smoke test. Decided: pieces of 16 MiB, put back together through the service worker; deploy with GitHub Actions + Wrangler, game files fetched from boxedwine.org and checked by SHA-256; address `wasmr.pages.dev`. Built: packaging, staging, limit check and `.github/workflows/deploy.yml` (not yet run on GitHub).

## Living room rebuild (2026-12-19)

Done: DESIGN.md (Living room, Bricolage Grotesque, colour per game, official key art); key art in `web/public/keyart/` with credits in the profiles; Living room stylesheet; library (full-screen key art crossfade, Library/Installed/Storage tabs, hero, tile rail as a listbox with arrow keys, Enter to play, I for details); game page (key art backdrop, hero, detail panels, credits); Storage page top bar; loader key art. Build and type-check pass.

Not yet verified: visual click-through and the antislop delivery gate, because the local server was stopped. Run `scripts/serve-site.sh jit 8080` and check.
