# Plan

Stage 2 of the [engineering process](process.md): the build split into phases, each with a "done when" test, and the checklist used for the website. The research behind it is in [research](research.md), measured results in [results](results.md), and every choice in [decisions](decisions/README.md).

## Goal

A free, hosted website. Someone opens a shared link, presses Play, and plays an original Windows game in the browser. Nothing is installed and no file is chosen. The game runs on the visitor's own computer through Boxedwine (WebAssembly). Its files stream into the browser on the first visit and are kept for later visits.

## Phases

| Phase | Done when | Status |
| --- | --- | --- |
| 0. Setup | Emscripten works and the pinned source is in place | Done |
| 1. Reproduce upstream | The reference workload runs from a repeatable setup | Done; manual mouse-capture check passed |
| 2. Choose games and prove compatibility | Real play reached, not only a menu | Done: Max Payne and Half-Life reached play; OpenArena parked |
| 3. Packaging and loading | A game starts from pieces on a local static server; cold, warm and interrupted downloads tested | Done ([decision 03](decisions/03-pieces.md)) |
| 4. Saves and settings | Saves persist and one game's saves never touch another's; export and import work | Done |
| 5. Website | A fresh visitor goes from the page to play without choosing a file | Done |
| 6. Deploy and share | The public link works as it did locally | Live at https://wasmr.pages.dev |
| 7. More games | Several games share one runtime with separate saves | Done: four games ([decision 17](decisions/17-catalogue.md)) |
| 8. Gates and play-testing | Every deploy passes Linux and Windows browser tests; a person play-tests the live site | Done ([decision 27](decisions/27-windows-tests-in-deploy.md), [decision 30](decisions/30-people-decide-and-test.md)) |
| 9. Audits | Each component and security audited, with every fix proven | Done ([audits](audits/README.md)) |

Plan items replaced by a decision:
- Chunks of 25 MiB became pieces of 16 MiB ([decision 03](decisions/03-pieces.md)).
- "Ship complete games, not trimmed ones" gave way to a trimmed SuperTuxKart ([decision 18](decisions/18-supertuxkart-trim.md)).
- "Click to play" after boot was removed ([decision 21](decisions/21-no-click-to-play.md)).
- "Stop the emulator after 15 minutes idle" became "pause, never unload" ([decision 08](decisions/08-pause-and-idle.md)).

## Web development checklist

Sources: the [Front-End Checklist](https://github.com/thedaviddias/Front-End-Checklist), the [web.dev PWA checklist](https://web.dev/articles/pwa-checklist) and [MDN PWA best practices](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Best_practices), adapted to this site. Where more than one standard option exists, the choice is recorded in [decisions](decisions/README.md).

**Document head and identity**
- [x] `lang`, `charset`, viewport, a unique `<title>` per page, meta description
- [x] Favicon as SVG plus a 32 px PNG, a 180 px `apple-touch-icon`, `theme-color`, `color-scheme`
- [x] Web app manifest with 192 and 512 px icons and a maskable icon
- [x] Link previews: Open Graph and a large-image card, a designed 1200 x 630 image (`scripts/make-og-image.mjs`)
- [x] Canonical URLs; per-game canonical and title set by the game page
- [x] `robots.txt` (engine and play pages not indexed); `noindex` on the play and 404 pages
- [x] `sitemap.xml` generated at build from the profiles

**Pages and states**
- [x] Library, game page, play page, Storage page, About page, custom 404 page, offline page
- [x] Loading stages with progress in MB, speed and time left; plain-language errors with Retry and Back
- [x] `noscript` message
- [x] Private windows: the game still plays, with a notice that it won't be kept
- [x] "A new version of wasmr is available · Reload" prompt ([decision 13](decisions/13-update-prompt.md))

**Accessibility (WCAG 2.1 AA)**
- [x] Skip link, landmarks, one `h1` per page, buttons for actions and links for navigation
- [x] Visible focus rings; the device panel is a native `<dialog>`
- [x] Text contrast of at least 4.5:1, checked for every game accent by a unit test
- [x] Reduced motion respected; icon buttons labelled; loading steps announced once each
- [ ] Lighthouse accessibility re-run on the four-game library (the earlier library scored 100 on all pages)

**Responsive and input**
- [x] Fluid layout; the hero stacks under 860 px
- [x] Fullscreen; the play bar hides while the mouse is captured
- [x] Controller support with per-game layouts and remapping ([decision 23](decisions/23-controller.md))
- [ ] Controller tested with a physical pad (so far only a simulated one)

**Performance**
- [x] Hashed asset names cached for a year; HTML and the service worker revalidate
- [x] Image sizes set, no layout shift; AVIF with WebP fallback ([decision 12](decisions/12-responsive-images.md))
- [x] Brotli on HTML, JS, JSON and `.wasm` (engine 4.46 MB to 1.16 MB)
- [ ] Lighthouse performance re-run on the four-game library

**Packaging, caching and versioning**
- [x] Service worker serving engine files and games from Cache Storage; engine cache named by content hash
- [x] 16 MiB pieces with a SHA-256 manifest; partial downloads resume; persistent storage requested

**Security and headers**
- [x] Cross-origin isolation, `nosniff`, referrer policy, `Permissions-Policy`, HSTS
- [x] Two enforced Content Security Policies ([decision 14](decisions/14-content-security-policy.md))
- [x] `_headers` as the single source; the local server reads it
- [x] No third-party scripts, trackers or cookies; error reports only when enabled ([decision 20](decisions/20-error-reports.md))

**Quality and operations**
- [x] TypeScript strict mode; Biome; Vitest; Playwright in installed Chrome, plus Chrome and Edge on a Windows runner ([decision 15](decisions/15-test-and-lint-tools.md))
- [x] Deploy pipeline with malware scan, browser tests, limit check and the last 3 deployments kept ([decision 04](decisions/04-ci-and-deploy.md))
- [ ] `production` environment limited to `main`, and required status checks on `main` ([security audit 002](audits/security-002.md) C18, [audit 007](audits/007-backend.md) B25)

## Later, not in scope now

R2 and a custom domain; Firefox, Safari and phones; 64-bit games; multiplayer; uploading your own program; a js-dos backend for DOS and Windows 9x titles.

## Open risks

- Graphics ceiling: the emulated CPU runs at about 600 to 1,650 MIPS in the tested games on the Apple M4 Pro reference, and about 120 to 330 MIPS on a low-end Intel Mac ([results](results.md)) (roughly a 1999 to 2002 PC), so the best targets are games from about 1999 to 2006, or light modern games such as trimmed SuperTuxKart.
- Speed score thresholds rest on one machine ([results](results.md), "Speed score").
- Licence records for the three commercial demos are incomplete ([credits and licences](credits-and-licences.md)).
