# Security audit 001 (2026-12-19)

**Method:** a two-pass audit, adapted from Cloudflare's published security-audit method.
1. Map the attack surface.
2. Hunt candidates across a coverage ledger.
3. A verifier pass, run separately and without the finder's conclusions, re-reads every cited line and tries to disprove each candidate. Local reproductions ran against 127.0.0.1:8080 with real Chrome. The live site got plain GET/HEAD requests only.

Each record is **confirmed**, **needs validation** or **rejected**. Only confirmed records carry a severity. Scope: the website, the engine page as deployed, the service worker, CI/CD and the hosting headers. The upstream Boxedwine C++ and WebAssembly internals are out of scope.

**Tool choice:** wasmr is a static site with no accounts, uploads or AI features. So the useful layers are:
- deterministic code rules (Semgrep, plus CodeQL already on);
- secret scanning (TruffleHog plus GitHub push protection);
- a passive live-site scan (OWASP ZAP);
- malware scanning of the third-party game files (ClamAV);
- one evidence-based deep audit (this document).

Scanners built for AI features or model prompts (Strix, PyRIT, SkillSpector, BLA) don't apply.

## Coverage ledger

| Surface | Boundary | Attack class | Status |
| --- | --- | --- | --- |
| Engine page URL parameters | Link from anyone → wasmr origin | HTML injection, config injection | Covered: C1, C2 |
| Site URL parameters (`?game`, `?debug`) | Link → site pages | DOM XSS | Covered: C11 rejected |
| Service worker | Network → cached code | Stale or poisoned cache | Covered: C3, C13 |
| Game downloads | CDN → browser storage | Integrity | Covered: C6, C7 rejected |
| Hosting headers | Other origins → site | CORS, framing, CSP | Covered: C12, N3 |
| Old deployments | Old versions → users | Exposure | Covered: C4 |
| CI/CD | Dependencies and PRs → deploy token | Supply chain, injection | Covered: C8, C9, C10, N2 |
| Committed engine build | Developer machine → users | Provenance | Covered: C5 |
| Browser storage values | User → site | Robustness | Covered: C14 |
| Git history | Repo → public | Leaked secrets | Covered: C15 rejected |

## Confirmed

| # | Severity | Finding | Observed result |
| --- | --- | --- | --- |
| C1 | Medium | **HTML injection on the engine page.** `overlayBase=` (and `extract=1` with a crafted zip) puts attacker markup into the status line via `innerHTML` (boxedwine-shell.js:693 → :779 → :2316) | One crafted link, no click needed: page spoofing and a `<meta refresh>` redirect to another site. The CSP blocked scripts and event handlers, except the engine's own 10 allowed handlers |
| C2 | Low | **The engine page accepts any configuration from the URL.** `ALLOW_PARAM_OVERRIDE_FROM_URL = true` (:10) and auto-run (:21). `app=MaxPayneDemo.zip&app-payload=<zip>&p=evil.exe` runs an attacker's program against that game's saves | Payload accepted and the game's save stores opened. The CSP blocked WebSocket and cross-origin fetch, so nothing can leave the site. Effect: read, change or delete local saves |
| C3 | Low | **Engine updates don't reach returning players.** `CACHE_VERSION` is a hand-edited string; the service worker serves engine JS/WASM cache-first | Without a manual bump, old engine code keeps running and security fixes (including C1's) never arrive |
| C4 | Low | **Every old deployment stays public** at `<hash>.wasmr.pages.dev` | Any engine bug stays reachable through old links. Separate origins, so no access to the main site's storage |
| C8 | Low | **The deploy token shares a job with all dependency code.** `npm ci`, the tests and the build run before the steps that receive `CLOUDFLARE_API_TOKEN`, and `npx wrangler` resolves transitive dependencies fresh | A compromised dev dependency could plant a fake `npx` via `$GITHUB_PATH` and steal the token. Not demonstrated |
| C5 | Info | Engine build provenance: CI ships `engine/jit` as committed | Byte-identical to a clean build of upstream c2136e3a on the test machine; reproducibility on another machine not tested |
| C12 | Info | Pages adds `Access-Control-Allow-Origin: *` to every file | Any site can read the pages and game pieces with `fetch()` (hotlinking) |
| C14 | Info | `wasmr.stats`/`wasmr.installed` set to valid JSON that isn't an object (e.g. `null`) throws on the library, game and Storage pages | Only the visitor's own browser can write these |
| N1 | Info | The Semgrep scan excludes `engine/jit`, so the C1 class isn't covered | Needs a targeted browser test |
| N2 | Info | A manual deploy run from *any* branch publishes to production | Anyone with write access could ship an unreviewed branch |
| N3 | Info | Local server headers differ from production (no CORS header) | Local tests miss production-only header behaviour |

## Rejected

| # | Claim | Why rejected |
| --- | --- | --- |
| C6 | Joined game files not whole-file hashed | Each piece and the total size are checked. The manifest is checked against the hash in the JS bundle, which comes from the same origin |
| C7 | CI cache poisoning | PR caches are ref-scoped, and every source is SHA-256-checked before use |
| C9 | Workflow injection | No untrusted context in any `run:` |
| C10 | PRs reaching the deploy token | Deploy steps skip pull requests; fork PRs get no secrets |
| C11 | DOM XSS in site code | The only `innerHTML` uses constant SVG icons; `?game` is lookup-only |
| C13 | Service worker message abuse | Same-origin only; no data used |
| C15 | Secrets in git history | Searched all 6 commits for common key formats: none |

## Added in this audit

- **Semgrep** runs on every PR and push (JS, TS, GitHub Actions and secrets rule packs) and reports to the Security tab. **TruffleHog** scans the whole git history.
- **OWASP ZAP baseline**, a passive scan of wasmr.pages.dev every Monday. Findings open an issue.
- **ClamAV** scans the boxedwine.org files, inside their archives, on every deploy. A detection, or a file too large to scan fully, blocks the deploy.
- All tools are pinned to exact versions (actions by commit SHA, images by digest).

## Fixes (decisions: [guard script](../decisions/07-engine-guard.md); [keep the last 3 deployments](../decisions/04-ci-and-deploy.md))

| # | Fix | Proof |
| --- | --- | --- |
| C1, C2 | `web/public/engine/guard.js`, added by `scripts/stage-site.sh` as the engine page's first script. It stops the page unless it's framed by `/play`, keeps only the 9 settings `/play` sends, and checks each against a strict pattern. A malformed or repeated setting stops the page. The engine files themselves are unchanged | 3 new browser tests. Opening the page directly lands on the library. Inside the player, `overlayBase`, `app-payload` and `extract` are dropped, and a malformed `overlay` stops the page. The verifier's own scripts now land on the library or find nothing to exploit. A game still starts with no policy violations |
| C3 | Separate caches. Games live in `wasmr-games` (stable; each file versioned on its own). Engine files live in `wasmr-engine-<hash of the files>`, so any engine change replaces them. Old `wasmr-v1-…` caches are adopted, so no game downloads again. Before a game starts, the player switches to the newest service worker | Browser tests: cold start, interrupted download, warm start |
| C4 | After each deploy, all but the 3 newest deployments are deleted through the Cloudflare API | First run on GitHub |
| C5 | `engine/jit/SHA256SUMS`, written by `update-engine.sh` and checked on every deploy by `check-deploy.mjs` | |
| C8, N2 | The deploy is split. A secret-free **build** job runs every package, test and script, with `npm ci --ignore-scripts`. A **deploy** job (environment `production`, main only) gets just the staged site and the token, and runs only Wrangler, installed from its own lockfile (`tools/deploy`, which Dependabot also watches) without install scripts | First run on GitHub |
| C12, N3 | `! Access-Control-Allow-Origin` in `_headers`. The local server now starts from Pages' default headers, so tests see what production sends | Live header check after deploy |
| C14 | `readObjectMap` (`src/local.ts`) reads stored maps safely | 3 unit tests (null, arrays, damaged JSON, non-object entries) |
| N1 | The guard is tested in the browser suite, which covers what Semgrep's exclusion skips | |
