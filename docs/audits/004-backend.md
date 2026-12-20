# Backend audit 004: hosting, headers and deploy (2026-12-19)

Scope: everything between the built site and a visitor's browser. That covers response headers, the security policy, caching, the deployable file set, Cloudflare Pages limits and the deploy path. The site is fully static and needs no server code.

## Research basis

- Cloudflare Pages free plan: 25 MiB per file, 20,000 files per site, 100 `_headers` rules, 500 builds a month, unlimited static bandwidth ([limits](https://developers.cloudflare.com/pages/platform/limits/), [file-count changelog](https://developers.cloudflare.com/changelog/post/2026-01-23-pages-file-limit-increase/)).
- `_headers` matches paths, merges rules, and removes a header set by a broader rule with `! Name` ([Pages headers](https://developers.cloudflare.com/pages/configuration/headers/)).
- R2 through `r2.dev` is rate-limited and meant for development only. Production use needs a custom domain, plus a CORS policy for cross-origin reads ([public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/), [R2 CORS](https://developers.cloudflare.com/r2/buckets/cors/)).
- WebAssembly under a CSP needs `'wasm-unsafe-eval'` and not `'unsafe-eval'`. Inline event handlers can be allowed one by one with `'unsafe-hashes'` and their hashes ([CSP Level 3](https://www.w3.org/TR/CSP/)).

## Measured

- A strict report-only policy over a full Half-Life start and first click logged four kinds of violation:

  | Violation | Count | Where it comes from |
  | --- | --- | --- |
  | WebAssembly compiles | 3,918 | The engine's JIT builds modules continuously |
  | Inline styles | 11 | |
  | Inline handlers | 11 | Engine page's built-in controls, blocked as the page loads |
  | `data:` image | 1 | |
- Deployable set: 63 site files (img 3.0 MB, assets 156 KB) plus the engine and packages. Every package is larger than 25 MiB:

  | Package | Size |
  | --- | --- |
  | Windows runtime | 207 MiB |
  | Need for Speed: Hot Pursuit 2 | 360 MiB |
  | Max Payne | 130 MiB |
  | Half-Life: Uplink | 49 MiB |
- The staging folder also links two packages that are not in the catalog: OpenArena (400 MiB) and System Shock 2 (69 MiB).

## Findings

| # | Priority | Finding | Fix |
| --- | --- | --- | --- |
| B1 | HIGH | All four packages exceed the 25 MiB per-file limit, so none can be deployed as they are | Phase 3 chunking, already planned ([plan](../plan.md)). How the pieces are put back together is a decision (below) |
| B2 | HIGH | No Content Security Policy | **Fixed.** Two enforced policies in `web/public/_headers`: a strict site policy, and an engine-page policy allowing `'wasm-unsafe-eval'`, blob workers, and the engine's 10 inline handlers by exact hash (`scripts/engine-csp-hashes.py`) |
| B3 | MEDIUM | Headers were written twice: in the local server's code and, later, in the planned `_headers` file. They could drift apart | **Fixed.** `_headers` is the single source; `scripts/static-server.mjs` now parses it, so local tests run with production headers |
| B4 | MEDIUM | No test that a game starts under the production headers | **Fixed.** `e2e/security.spec.ts` plays a game to first click and fails on any policy violation or missing cross-origin isolation. 9/9 browser tests pass |
| B5 | MEDIUM | Staging includes packages that are not in the catalog | Deploy from the catalog only: stage the engine, runtime, and the packages that profiles name |
| B6 | MEDIUM | No deploy path, account or tooling (Wrangler not installed) | Decision (below) |
| B7 | LOW | `/img/*` revalidates on every visit, although the files rarely change | Cache for a day; long-cache chunk files with hashed names; keep the manifest and HTML revalidating |
| B8 | LOW | Offline page not built (left over from the frontend checklist) | The service worker serves a small "You're offline" page for navigations when the network fails |
| B9 | INFO | Inline styles stay allowed (`style-src 'unsafe-inline'`) | The engine page needs them. On site pages the risk is low (styles cannot run code); removing them means moving two style attributes into CSS |

## Passing

- Cross-origin isolation: `crossOriginIsolated` is true under the new headers.
- `nosniff`, a strict referrer policy and a narrow Permissions-Policy are set.
- `frame-ancestors 'self'` stops other sites from framing the player.
- The 404 page keeps its 404 status.
- Hashed assets are cached for a year.
- HTTPS and HSTS are automatic on `*.pages.dev` (`.dev` is HSTS-preloaded).

## Decisions (2026-12-19)

| Topic | Choice |
| --- | --- |
| Reassembly | The page downloads the pieces and saves one file that the service worker hands to the engine. Boxedwine stays unmodified. Browsers without service workers get an "Open in Chrome" message |
| Piece size | 16 MiB, 3 downloads at once |
| Deploy | GitHub Actions on push, uploading with Wrangler (direct upload) |
| Address | `wasmr.pages.dev` |

Three more decisions, each taken because one option was clearly cheaper and safe:

| Topic | Decision | Reason |
| --- | --- | --- |
| Game files in CI | Downloaded from their sources, checked against pinned SHA-256s, kept in the Actions cache. No Git LFS | LFS's free quota would not cover about 750 MiB per deploy ([decision](../decisions/05-game-files-outside-git.md)) |
| Engine build | The built engine files (about 5 MB) are committed, not rebuilt with Emscripten in CI | A 61 s Emscripten build on every deploy buys nothing while the engine commit is pinned ([decision](../decisions/06-committed-engine-build.md)) |
| Inline styles | Stay allowed (B9) | The engine page needs them; styles cannot run code ([decision](../decisions/14-content-security-policy.md)) |

## Follow-up: built (2026-12-19)

| # | Status | What changed |
| --- | --- | --- |
| B1 | Fixed | `scripts/package.mjs` checks each source's size and SHA-256, then splits it into 16 MiB pieces under `/packages/<sha16>/` with a manifest (49 pieces, 745 MiB). In the browser (`src/packages.ts`), pieces download 3 at a time, each is checked against its SHA-256 and retried up to 3 times, and finished pieces are kept, so an interrupted download resumes. The pieces are then joined into the file the engine reads. Browsers without storage get a clear "can't run games" message |
| B5 | Fixed | `scripts/stage-site.sh` stages only the web app, the committed engine (`engine/jit/`, copied by `scripts/update-engine.sh`) and the catalog's pieces. `scripts/check-deploy.mjs` enforces the Pages limits and checks that every catalog package is complete |
| B6 | Built | `.github/workflows/deploy.yml` runs on push to main: lint, types, unit tests, download and split, browser tests, stage, limit check, then `wrangler pages deploy`. Pull requests run the checks only. Not yet run on GitHub at the time of this audit |
| B7 | Fixed | `/packages/*` cached for a year (immutable), `/img/*` for a day |
| B8 | Fixed | `offline.html`, served by the service worker when a page can't load. The 404 page now uses the Living room colours |

Tests:
- 17 unit tests.
- 11 browser tests, passing in normal mode and in CI's software-rendering mode. They cover the library, the game and Storage pages, a cold start, an interrupted download that resumes without refetching finished pieces, a warm start with no downloads, the offline page, the 404 page, and zero policy violations.
- Staged deploy: 123 files, 754 MiB, within the limits.
