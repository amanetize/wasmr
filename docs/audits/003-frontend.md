# Frontend audit 003

Date: 2026-12-19. The frontend loop of the working method ([how it was built](../how-it-was-built.md)): research, audit, decide, fix, prove.

Sources: Lighthouse 12 (mobile emulation, simulated slow 4G and 4× CPU throttling), the build output, code review against the web.dev and Front-End Checklist items in the [plan](../plan.md).

## Measurements

| Page | Performance | Accessibility | Best practices | SEO | LCP | CLS | Total blocking time |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Library `/` | 52 | 100 | 100 | 100 | 5.3 s | 0.039 | 2,150 ms |
| Game page | 38 | 100 | 100 | 100 | 5.4 s | **0.491** | 960 ms |
| Storage | 74 | 100 | 100 | 100 | 2.1 s | 0 | 1,430 ms |

JavaScript is about 18 KB gzip across all pages. CSS is 4.7 KB gzip. The font is 131 KB for the Latin file alone.

Lighthouse uses a slow phone profile. Desktop numbers will be better, but the causes are the same.

## Findings

| # | Pri | Finding | Evidence | Fix |
| --- | --- | --- | --- | --- |
| F1 | HIGH | The device speed test blocks the page on every new tab session | About 1 s of scripting at document level (`bootup-time`); the 250 ms loop runs on the main thread, ×4 under throttling | Run it in a Web Worker after first paint; keep the result for a day instead of a session |
| F2 | HIGH | Key art is far too large for the screen it lands on | Half-Life key art 677 KB, with 620 KB wasted on a phone | Responsive sizes (for example 960, 1600 and 2560 px wide) in a modern format with `srcset` |
| F3 | HIGH | Box art is oversized for tiles | 250–340 KB each for tiles shown about 150–184 px wide | Tile-size variants (for example 240 and 480 px wide) with `srcset`; keep the large file for the loader |
| F4 | HIGH | The game page jumps as it loads (CLS 0.49) | The hero and panels are injected after the script runs and push content down | Render the hero before any waiting; reserve panel heights |
| F5 | MEDIUM | The font file carries axes the site doesn't use | 131 KB variable font with width, optical-size and weight axes | Use the weight-only variable file; subset to Latin |
| F6 | MEDIUM | The library always preloads Half-Life's key art | A hard-coded `<img src>` is wasted when another game is selected | Pick the first image from saved state with a tiny inline script, or keep the default and accept it |
| F7 | MEDIUM | No "new version" handling for the service worker | `skipWaiting` swaps code under an open page; no notice | Decision: prompt or silent (see below) |
| F8 | MEDIUM | The cache version is written in two places | `CACHE_VERSION` is in both `sw.js` and `catalog.ts`, so they can drift | Generate `sw.js`'s value at build time |
| F9 | MEDIUM | No automated tests or linting | Only `tsc` runs | Decision: tooling (see below) |
| F10 | LOW | Nine unused font packages remain from the samples | `package.json` dependencies | Remove them |
| F11 | LOW | A startup trace is logged to the console on every play | `console.debug` in `play.ts` | Keep it behind a `?debug` flag |
| F12 | LOW | No Content Security Policy | Local server and planned headers | Add it in the backend loop (needs `wasm-unsafe-eval`, blob workers and same-origin frames) |

## Passing

Accessibility 100, best practices 100, SEO 100 on all three pages; small JavaScript; hashed assets cached for a year; keyboard support on the tile rail; reduced motion respected.

## Follow-up: fixes applied (2026-12-19)

Decisions: AVIF with WebP fallback; prompt to reload on new versions; Playwright plus Vitest; Biome ([responsive images](../decisions/12-responsive-images.md), [update prompt](../decisions/13-update-prompt.md), [test tools](../decisions/15-test-and-lint-tools.md)).

| # | Status | What changed |
| --- | --- | --- |
| F1 | Fixed | Speed test moved to a Web Worker (`src/bench.worker.ts`) and cached for 24 h; the whole device check waits for an idle moment |
| F2/F3 | Fixed | `scripts/build-images.sh` makes AVIF and WebP at 960/1600/2560 (key art) and 240/480/720 (box art) from `web/art-src/`; `<picture>` with `sizes` everywhere (`src/images.ts`) |
| F4 | Fixed | Panel heights reserved on the game page; the private-window notice now floats (dismissible), so its late arrival no longer moves content |
| F5 | Fixed | Weight-only Bricolage file: 44 KB instead of 132 KB |
| F6 | Accepted | The default first image stays Half-Life's; it is now about 35–90 KB, so a wasted fetch is cheap |
| F7 | Fixed | The service worker waits; library, game and Storage show "A new version of wasmr is available · Reload"; the play page never interrupts a game |
| F8 | Fixed | One `src/version.ts`; `sw.js` is generated from `sw.template.js` at build |
| F9 | Fixed | Biome (`npm run lint`/`format`), Vitest with 17 unit tests (`npm test`), and Playwright with 8 smoke tests in installed Chrome (`npm run e2e`); `npm run check` runs lint, types and units |
| F10 | Fixed | Nine unused font packages removed |
| F11 | Fixed | Startup trace only with `?debug` |
| F12 | Open | CSP belongs to the backend loop |

### After (Lighthouse, same mobile profile)

| Page | Performance | A11y | Best practices | SEO | LCP | CLS | TBT | Weight |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Library | 52 → **100** | 100 | 100 | 100 | 5.3 → 1.7 s | 0.039 | 2,150 → 0 ms | 211 KB |
| Game page | 38 → **98** | 100 | 100 | 100 | 5.4 → 1.8 s | 0.491 → 0.09 | 960 → 0 ms | 122 KB |
| Storage | 74 → **98** | 100 | 100 | 100 | 2.1 → 1.7 s | 0.096 | 1,430 → 0 ms | 92 KB |

The Playwright play test confirmed, in real Chrome, that the service worker stores the 268 MB download and Windows starts.
