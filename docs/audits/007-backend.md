# Backend audit 007: hosting, CI and packaging (2026-12-20)

Scope: everything between the repository and a visitor's browser that is not page or player code. That covers response headers, caching, the deploy workflow, game packaging and the release mirror, Cloudflare Pages limits, Sentry reporting, dependencies, the local server, and comments in the files below.

Files in scope: `web/public/_headers`, `web/public/robots.txt`, `.github/workflows/*`, `.github/dependabot.yml`, `.github/zap-rules.tsv`, `scripts/package.mjs`, `stage-site.sh`, `check-deploy.mjs`, `static-server.mjs`, `serve-site.sh`, `serve-upstream.sh`, `update-engine.sh`, `engine-csp-hashes.py`, `repack-supertuxkart.sh`, `trim-supertuxkart.py`, `tools/deploy/**`, `web/package.json`, lockfiles, `vite.config.ts`, `playwright.config.ts`, `biome.json`, `tsconfig.json`, `web/src/errors.ts`, `config.ts`, `sentry-lite.ts`, `.gitignore`, `web/e2e/smoke.spec.ts`, `web/e2e/security.spec.ts`.

Baseline already closed and not repeated here: audit 004 (B1 to B9) and security audit 001 (C1 to C15, N1 to N3). Security findings from this pass are in [security audit 002](security-002.md); this file cross-references them.

Commit audited: `545a019` (main).

## Measured

### Deploy workflow, last 10 runs

| Run | Event | Result | Build job | ClamAV step | Browser tests |
| --- | --- | --- | --- | --- | --- |
| 29 | push main | success | 910 s | 750 s | 114 s |
| 28 | PR | success | 1032 s | 847 s | 154 s |
| 27 | push main | success | 865 s | 705 s | 106 s |
| 26 | PR | success | 984 s | 819 s | 135 s |
| 25 | PR | failure (stale test expectation) | 776 s | 643 s | 106 s |
| 24 | push main | success | 925 s | 731 s | 144 s |
| 23 | PR | success | 797 s | 654 s | 119 s |
| 22 | PR | cancelled | 327 s | 302 s | n/a |
| 21 | PR | failure (click test after a player change) | 688 s | 555 s | 98 s |
| 20 | manual, main | success | 814 s | 645 s | 119 s |

- Median successful build: 910 s (15 min). The ClamAV step is 80% of it (median 731 s). Every other build step takes under 30 s; lint, types and unit tests take 2 s.
- The deploy job takes 29 to 86 s. Wrangler uploaded 18 of 133 files on run 29 (the rest were already on Pages).
- Run 17 (Dec 19) failed on a race in the saves browser test (`IDBDatabase.transaction`: object store not found). The test was fixed in a later run; `playwright.config.ts` still has `retries: 0`.

### Game file cache (run 29 log)

- Cache restored from an older key through `restore-keys`: 893 MB.
- ClamAV scanned 14 files and read 904.8 MiB. The five catalog files total 517.4 MB (493 MiB). About 410 MiB of the cache belongs to games no longer in the catalog, and it is scanned on every run.

### Staged site (run 29, `check-deploy.mjs`)

| Limit (Pages free plan) | Value | Headroom |
| --- | --- | --- |
| Files, 20,000 | 134 | 99% free |
| Largest file, 25 MiB | 16 MiB (pieces); 4.3 MB `boxedwine.wasm` | 9 MiB |
| `_headers` rules, 100 | 6 | 94 free |
| Total | 502 MiB | no limit |

The `site` artifact (about 500 MB) is uploaded with compression level 6, although the pieces are zip data; the upload step takes 16 to 29 s.

### Release mirror (`game-files`)

14 assets. Only 5 are in the catalog. The other 9 are for removed games: `web-nfshp2-v56-r3.zip` (377 MB), `OP2Demo.zip`, `mtm.zip`, `norse.zip`, `arcade.zip`, `pb2.zip`, `pinball.zip`, `castl11a.zip`, `ski32.zip`. `supertuxkart-1.5-wasmr1.zip` was uploaded by the Game packages workflow from the `showcase` branch (run 1).

### Dependencies (`npm view`, read-only)

| Package | Locked | Latest |
| --- | --- | --- |
| typescript | 7.0.2 | 7.1.2 |
| vite | 8.4.4 | 8.4.4 |
| vitest | 5.1.2 | 5.1.2 |
| @playwright/test | 1.66.1 | 1.66.1 |
| @biomejs/biome | 2.6.11 | 2.6.11 |
| @sentry/browser | 11.28.0 | 11.28.0 |
| wrangler (tools/deploy) | 4.176.0 | 4.176.0 |

`npm audit`: 0 vulnerabilities in `web` and in `tools/deploy`. Vite prints a warning three times per run: `vite.config.ts` uses `__dirname` and an import without a file extension, which the planned native config loader won't support.

### Linters

- `actionlint 1.7.7` with `shellcheck 0.12.0`: two warnings (SC2337, grep -q in a pipe) at `deploy.yml:149` and `game-packages.yml:47`.
- `shellcheck scripts/*.sh`: info only (SC2012 in `build-images.sh`, SC1091 in `update-engine.sh`).
- `tsc` with `e2e/`, `vite.config.ts` and `playwright.config.ts` included fails: no Node types, and implicit `any` in `smoke.spec.ts`. These files are never type-checked today (`tsconfig.json` includes only `src`).

### Not measured

The live site (`wasmr.pages.dev`) and the GitHub environment settings were not reachable from the audit machine. Live headers were checked against the local server only.

## Findings

| # | Priority | Finding |
| --- | --- | --- |
| B10 | HIGH | ClamAV rescans unchanged, checksum-pinned files on every push and PR |
| B11 | HIGH | The game file cache keeps removed games forever and they are scanned every run |
| B12 | HIGH | The public release still hosts 9 game files that are not in the catalog |
| B13 | MEDIUM | The deployed build is not the build the browser tests ran against |
| B14 | MEDIUM | Sentry setup: undisclosed data, no release, duplicate reports, a wrong comment |
| B15 | MEDIUM | Scanner images are pinned by digest and nothing updates them |
| B16 | MEDIUM | Only Half-Life is started under the production policy in CI |
| B17 | MEDIUM | Browser tests, Playwright and Vite configs are never type-checked |
| B18 | LOW | Fixed sleeps and no retries in the browser tests |
| B19 | LOW | Workflow scripts run without `pipefail` |
| B20 | LOW | Game packages workflow: write token for the whole job, leftover branch rule |
| B21 | LOW | Superseded PR runs are not cancelled |
| B22 | LOW | Artifact upload compresses zip data |
| B23 | LOW | Local server: no XML type, crashes on a malformed address |
| B24 | LOW | Vite config uses features the native config loader drops |
| B25 | LOW | `main` ruleset doesn't require the build check |
| B26 | INFO | TypeScript one minor version behind |

### B10 (HIGH): ClamAV rescans unchanged files on every run

Evidence: `.github/workflows/deploy.yml:77-84` scans all of `runtime/downloads` on every push and PR. Measured median 731 s of a 910 s build. The files it scans are pinned by SHA-256 (`scripts/package.mjs:90-92`), so their bytes never change between runs; only the signature set can.

Why it matters: every PR push waits 13 to 17 minutes, and most of that repeats a scan whose answer can't change while the image (and so the signatures, see B15) stays the same.

Fix: scan only when the scanned input changes.
1. Compute a key from the catalog's SHA-256 list plus the ClamAV image digest.
2. Restore a small marker file with `actions/cache` under that key. Skip the scan when it exists; otherwise scan and save the marker.
3. Add a weekly `schedule:` job (or a step in `security.yml`) that scans with fresh signatures (B15) regardless of the marker.

Check: a PR that changes no profile shows the ClamAV step skipped and a build under 4 minutes; a PR that changes a package SHA-256 runs the scan.

### B11 (HIGH): the cache keeps removed games

Evidence: `deploy.yml:59-64` uses `key: boxedwine-sources-${{ hashFiles('web/src/runtime.json', 'profiles/*.json') }}` with `restore-keys: boxedwine-sources-`. Any profile edit, even a description, makes a new key, which is then restored from the previous cache with all its files and saved again. Run 29: 893 MB cache, 14 files, 905 MiB scanned, against 493 MiB in the catalog.

Why it matters: about 45% of scan time and cache size is for games no longer shipped, and the cache only grows.

Fix:
- Add `--prune` to `scripts/package.mjs`: after packaging, delete files in `--cache` that no catalog item names.
- Key the cache on the package hashes only, for example a step that writes the sorted SHA-256 list to a file and `hashFiles` of that file, so text edits to profiles reuse the cache.

Check: the ClamAV summary reports 5 files and about 493 MiB read; the cache size in the log drops to about 500 MB.

### B12 (HIGH): unused game files in the public release

Evidence: `gh api repos/amanetize/wasmr/releases/tags/game-files` lists 14 assets; 9 belong to games removed from `profiles/` (list under Measured). The largest is a 377 MB Need for Speed: Hot Pursuit 2 build.

Why it matters: the repository is public and the release is a download page. It redistributes commercial game builds that the site no longer uses and that the project no longer vouches for, and the library cut to 4 games doesn't show there.

Fix: delete the 9 assets (`gh release delete-asset game-files <name>`). Add a check to `check-deploy.mjs` or a small CI step that lists release assets read-only and fails when an asset is not named by `runtime.json` or a profile.

Check: the release lists exactly the 5 catalog files; the new check fails if an extra asset is uploaded.

### B13 (MEDIUM): the deployed build differs from the tested build

Evidence: `npm run e2e` (`deploy.yml:86-88`) builds through `scripts/serve-site.sh`, with no `VITE_SENTRY_DSN`. The "Stage the site" step (`deploy.yml:98-105`) then rebuilds with `VITE_SENTRY_DSN: ${{ vars.SENTRY_DSN }}`. The run 29 log shows the DSN set only in the stage step. The only Sentry test is "with error reports off, nothing is sent" (`web/e2e/security.spec.ts:103-112`).

Why it matters: the shipped pages load `sentry-lite` (90 kB) after idle and post to `*.ingest.de.sentry.io`. That path, its CSP `connect-src` entry and the `beforeSend` scrubbing have never run in CI.

Fix:
- Set `VITE_SENTRY_DSN` at job level so tests and deploy use one build, or build once and point the test server at `deploy/`.
- Add a browser test that builds with a fake DSN (`https://public@o1.ingest.de.sentry.io/1`), intercepts `**/api/1/envelope/**` with `page.route`, forces a failure (`/play?game=nope` or a thrown error), and asserts the envelope has no `user`, no fragment in `request.url`, the expected tags, and no CSP violation.

Check: the new test passes and fails if `beforeSend` is removed or the CSP entry is dropped.

### B14 (MEDIUM): Sentry setup

Evidence (`web/src/errors.ts`, `@sentry/browser` 11.28.0 in `node_modules`):
- Default integrations stay on (`sdk.js:22-35`): Breadcrumbs, Console, CultureContext, BrowserSession and others. Events therefore carry recent clicks (element selectors), navigations, fetch URLs, console warnings, and the visitor's locale and time zone. The About page (`web/src/about.ts:30`) lists only "what failed, which game, the loading step, your browser and version, and the device check result". Security candidate C16.
- No `release` is set. Issues can't be tied to a deploy, and BrowserSession drops sessions only because `release` is missing (`chunks/fetch.js:962-964`); setting a release later would start a request on every page view.
- `tracesSampleRate: 0` (line 40) does nothing; no tracing integration is loaded.
- Lines 32-33 add `error` and `unhandledrejection` listeners that stay after the SDK loads, next to the SDK's own GlobalHandlers. A non-Error rejection is reported twice (once as our message, once as the SDK's "Non-Error promise rejection"); Dedupe only matches identical events.
- Line 43 says the address keeps "no query details beyond the game id", but the code only drops the fragment. Today the only query keys are `game` and `debug`, so nothing private leaks; the comment is still wrong.

What is right: `dataCollection.userInfo: false` makes the SDK send `infer_ip: "never"` (`client.js:29-33`), so the "IP address is not stored" line holds without a Sentry project setting.

Fix (one place, `errors.ts`):
```ts
s.init({
  dsn: SENTRY_DSN,
  release: import.meta.env.VITE_RELEASE, // set to GITHUB_SHA in the stage step
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
  integrations: (all) => all.filter((i) => !["Breadcrumbs", "CultureContext", "BrowserSession"].includes(i.name)),
  initialScope: { tags: { page } },
  beforeSend(event) { ... },
});
```
Remove the two window listeners once `sentry` is set (keep them only to queue early errors). Then the About text matches what is sent; if breadcrumbs are kept instead, the About text (site pages fix (audit 005)) must say so.

Check: the B13 envelope test asserts no `breadcrumbs`, no `contexts.culture`, `release` equal to the commit, and one event per thrown non-Error rejection.

### B15 (MEDIUM): scanner images are never updated

Evidence: `deploy.yml:80` runs `clamav/clamav:stable@sha256:46eb…` with `clamscan` as the command, so the image's entrypoint doesn't run `freshclam`. Run 29 shows only the image pull, then the scan: the signature set is whatever that digest was built with. The comment at line 75 says "The image carries current signatures", which is true only on the day the digest was taken. `.github/dependabot.yml` watches npm and `github-actions`; image digests inside `run:` commands (ClamAV, TruffleHog at `security.yml:55`) are outside both. Security candidate C17.

Why it matters: the malware scan loses value every week, and nothing flags it.

Fix: either run `freshclam` first (`docker run --rm --entrypoint sh … -c 'freshclam --stdout && clamscan …'`), or keep the digest and add a monthly reminder issue (a scheduled workflow) to bump ClamAV and TruffleHog digests. Pair with the weekly scan in B10.

Check: the ClamAV log prints a `daily.cvd` or `daily.cld` version from the current week.

### B16 (MEDIUM): only Half-Life starts under the production policy in CI

Evidence: `web/e2e/security.spec.ts:19` plays `halflife` only. SuperTuxKart (featured, `app` mount, DirectX 9 arguments, smooth scaling) and Max Payne (a `cmd /c` setup line of 760 characters, near the guard's 1,000 limit) never start under the production CSP in CI. A Node simulation of `catalog.ts` `engineUrl` against `guard.js` `ALLOWED` shows all four profiles pass today; nothing keeps it that way.

Fix:
- A unit test (Vitest, milliseconds) that loads the guard's patterns and checks every profile's `engineUrl` passes them, including length. Export the pattern table from a small module both files use, or read it from `guard.js` as the simulation did.
- Parametrize "a game starts with no security policy violations" over the profiles, or at least add SuperTuxKart. Each costs about 45 s, affordable after B10.

Check: change a profile's `args` to include `;` and the unit test fails.

### B17 (MEDIUM): tests and configs are never type-checked

Evidence: `web/tsconfig.json` includes only `src`. `tsc` over `e2e/`, `vite.config.ts` and `playwright.config.ts` reports missing Node types and implicit `any` (`smoke.spec.ts:5,7,28,34,120`). Playwright and Vite strip types without checking them.

Why it matters: the tests guard the deploy, yet a type error in them (a wrong field name on a profile, a misspelled option) passes with no error.

Fix: add `@types/node` as a dev dependency and a `tsconfig.node.json` (`"types": ["node"]`, includes `e2e`, `*.config.ts`); make `typecheck` run `tsc --noEmit && tsc --noEmit -p tsconfig.node.json`.

Check: `npm run typecheck` covers both and passes after the implicit `any` fixes.

### B18 (LOW): fixed sleeps and no retries in browser tests

Evidence: `playwright.config.ts:11` `retries: 0`; 8 `waitForTimeout` calls, three of them gating assertions (`security.spec.ts:69`, `:84`, `:110`). Run 17 failed on a timing race in the saves test.

Fix: replace the sleeps with `await expect.poll(() => frame?.url())` or `page.waitForEvent("framenavigated")`; set `retries: process.env.CI ? 1 : 0` so a one-off flake doesn't block a deploy, and Playwright still lists the test as flaky in the report.

Check: run the suite 5 times in CI mode (`--repeat-each=5`); no failures.

### B19 (LOW): workflow scripts run without pipefail

Evidence: the run 29 log shows `shell: /usr/bin/bash -e {0}`. Without `pipefail`:
- `deploy.yml:172`: if `curl` fails, `jq` reads nothing, `batch` is empty, the loop breaks and the step passes with nothing deleted. Old deployments stay public with no warning (C27).
- `deploy.yml:150`: a failing `wrangler pages project list` reads as "project missing" and runs `create`.
- `game-packages.yml:48`: a failing `gh release view` reads as "not published".
actionlint flags both `grep -q` pipes (SC2337).

Fix: `defaults: run: shell: bash` at the top of each workflow (gives `-eo pipefail`). In the cleanup step, sort by `created_on` instead of trusting API order (the value is already fetched and dropped), and print `found N, kept M` instead of `kept 4 -> 3`.

Check: point the cleanup at a wrong account id in a test run; the step fails.

### B20 (LOW): game packages workflow privileges

Evidence: `game-packages.yml:9-15` runs on a push to any branch touching the scripts; `:24-25` gives the whole job `contents: write`; `:44` publishes from `main`, any manual run, or any `showcase*` branch. The STK asset was published from `showcase`.

Fix: split into a `build` job (read-only, uploads the zip as an artifact) and a `publish` job (`contents: write`, `if: github.ref == 'refs/heads/main'`). Drop the `showcase` condition. The installer is already pinned (`repack-supertuxkart.sh:8,12`) and the output is pinned in the profile, so this is least privilege, not a hole (C19).

Check: a manual run from a branch builds and skips publishing.

### B21 (LOW): superseded PR runs keep running

Evidence: `deploy.yml:29-31` `cancel-in-progress: false` for every ref. Run 22 was cancelled by hand after a newer push.

Fix: `cancel-in-progress: ${{ github.event_name == 'pull_request' }}` (keeps main deploys queued, cancels stale PR runs).

Check: two quick pushes to a PR; the first run shows cancelled.

### B22 (LOW): artifact compression

Evidence: `deploy.yml:107-114` uses the default `compression-level: 6` on 500 MB of zip pieces; the upload takes 16 to 29 s.

Fix: `compression-level: 0`.

Check: the upload step time drops.

### B23 (LOW): local server gaps

Evidence (`scripts/static-server.mjs`):
- `TYPES` (lines 18-34) has no `.xml`; `/sitemap.xml` is served as `application/octet-stream` locally (checked), while Pages sends XML.
- Line 89: `decodeURIComponent` throws on `/%E0%A4%A`, the async handler rejects, and the server exits (`URIError: URI malformed`, checked). Local only, bound to 127.0.0.1 (C25).

Fix: add `".xml": "application/xml; charset=utf-8"`; wrap the decode in `try` and answer 400.

Check: `curl -I /sitemap.xml` shows XML; `curl /%E0%A4%A` returns 400 and the server keeps serving.

### B24 (LOW): Vite config and the native loader

Evidence: Vite warns on every build that `vite.config.ts:12` uses `__dirname` and `:6` imports `./src/version` without an extension.

Fix: `import.meta.dirname`, and `./src/version.ts` (with `allowImportingTsExtensions` in the B17 Node tsconfig).

Check: the warning is gone from the build log.

### B25 (LOW): branch rules

Evidence: the "Protect main" ruleset has only `deletion` and `non_fast_forward` (`gh api repos/amanetize/wasmr/rules/branches/main`). A PR can be merged with a red build. A push to main is still built and tested before deploy, so a red merge doesn't ship, but main goes red.

Fix: add a "required status checks" rule for `build` (Deploy) and the Security jobs.

Check: a PR with a failing build shows merge blocked.

### B26 (INFO): TypeScript 7.1.2

TypeScript is one minor version behind; Dependabot's weekly grouped PR will cover it. Everything else is current and audit-clean.

## Passing

- Headers: CSP, COOP/COEP/CORP, HSTS, `nosniff`, referrer and permissions policies come from `_headers` alone; the local server reads the same file. The CORS default is removed. 6 of 100 rules.
- Caching: hashed `/assets/*` and content-named `/packages/*` are immutable for a year; HTML, the engine and `sw.js` revalidate.
- Packaging: every download, mirror or origin, is checked for size and SHA-256 before splitting (`package.mjs:89-92`); pieces carry their own hashes; `check-deploy.mjs` enforces Pages limits, whole-zip exclusion and the engine's `SHA256SUMS`.
- The mirror is a speed and availability fallback, not a trust root: a swapped asset fails the pinned hash.
- SuperTuxKart repack: installer pinned by SHA-256, sorted entries, fixed timestamps; an existing release asset is never replaced.
- Sitemap: generated from profiles at build time, ids URL-encoded and `&` escaped, matches `game.ts` (`?game=`).
- Deploy split: the build job has no secrets; the deploy job installs Wrangler from its own lockfile with `--ignore-scripts`; actions are pinned to SHAs.

## Comments

Rules: comments say what the code means, in short plain sentences. No history, decisions, audit ids, record paths or ownership notes.

| # | Where | Current | Replacement |
| --- | --- | --- | --- |
| K1 | `.github/workflows/deploy.yml:8-11` | "…A compromised dev dependency therefore can't reach the token (records/security-audit-001.md, C8)." | "…so a compromised dev dependency can't reach the token." |
| K2 | `.github/workflows/deploy.yml:16-17` | "Game files are not in git: scripts/package.mjs downloads them from boxedwine.org, checks…" | "Game files are not in git: scripts/package.mjs downloads them (this repository's game-files release first, then each file's source), checks each against its pinned SHA-256 and splits it into pieces. Downloads are cached between runs." |
| K3 | `.github/workflows/deploy.yml:73-76` | "The game files come from a third party (boxedwine.org)… The image carries current signatures…" | "Scan the downloaded game files, inside archives too, before they are published. A detection, or a file too large to scan fully, fails the run. The runtime archive alone takes over 2 minutes, so allow 15." (Add the signature update from B15.) |
| K4 | `.github/workflows/deploy.yml:163-165` | "…so old bugs don't stay live (records/security-audit-001.md, C4)." | "Every deployment stays reachable at its own <hash>.wasmr.pages.dev address. Keep the 3 newest for quick rollbacks and delete the rest, so old bugs don't stay live." |
| K5 | `.github/workflows/deploy.yml:1-17` | Also: no mention of the `SENTRY_DSN` repository variable | Add one line under the secrets: "Optional repository variable SENTRY_DSN turns on error reports." |
| K6 | `.github/workflows/security.yml:31` | "engine/jit is the unmodified upstream Boxedwine build; it is audited separately." | "engine/jit is upstream Boxedwine's build, not this project's code." |
| K7 | `scripts/stage-site.sh:16-17` | "…runs before any engine script. See that file and records/security-audit-001.md." | "The engine page gets one addition: web/public/engine/guard.js runs before any engine script." |
| K8 | `scripts/stage-site.sh:25-28` | "…A recorded cache made start-up no faster and added 36 MB (records/jit-cache.md), so ship empty ones…" | "Boxedwine asks for an optional JIT cache (wasm-jit-modules.zip, or <app>-jit-modules.zip for app= games). Ship empty ones: the engine reads an empty zip as no cache, instead of getting a 404." |
| K9 | `web/src/errors.ts:43` | "Keep the address without query details beyond the game id, and drop anything user-like." | "Drop user fields and send the page address without its fragment." (Or keep the wording once `urlQueryParams: false` is set, B14.) |
| K10 | `web/src/errors.ts:4-5` | "What is sent is listed on the About page: what failed, the game, the loading step, the browser and the device check result." | Keep after the B14 fix; otherwise add "recent clicks and page loads, locale and time zone" to match what is sent. |
| K11 | `web/e2e/security.spec.ts:52` | "The engine page must not take its setup from a crafted link (records/security-audit-001.md, C1/C2)." | "The engine page must not take its setup from a crafted link." |
| K12 | `.gitignore:1` | "# upstream source (pinned commit recorded in records/)" | "# upstream Boxedwine source (the built commit is in engine/jit/BUILD.txt)" |
| K13 | `web/public/engine/guard.js:1-4` (fix area: player fix (audit 006)) | "…a crafted link could inject markup or load an attacker's program (records/security-audit-001.md, C1 and C2). This guard:" | "…a crafted link could inject markup or load another program. This guard:" |
| K14 | `web/sw.template.js:13-14` (fix area: player fix (audit 006)) | "(a choice attributed to a person: prompt to reload, never swap code under a running game)" | "A new version waits until the page asks it to take over, so code never changes under a running game." |
| K15 | `web/src/play.ts:224` (fix area: player fix (audit 006)) | "…its own (records/phase1.md)." | Delete the parenthesis. |
| K16 | `web/src/device.ts:66` (fix area: player fix (audit 006)) | "Score 1.0 is calibrated to an Apple M4 Pro in Chrome (see records/)." | "Score 1.0 is an Apple M4 Pro in Chrome." |
| K17 | `web/src/styles.css:3,5` (fix area: site pages fix (audit 005)) | "Decisions and reasons (R-31):" and "Bricolage Grotesque for everything: a choice attributed to a person after two rounds of samples." | "Design notes:" and "Bricolage Grotesque for everything: one family keeps the console feel." |
| K18 | `web/src/images.ts:1` (fix area: site pages fix (audit 005)) | "Responsive art: AVIF with a WebP fallback at several widths (a choice attributed to a person)." | "Responsive art: AVIF with a WebP fallback at several widths." |
| K19 | `web/src/library.ts:30` (fix area: site pages fix (audit 005)) | "…then a person's order (profile "order", best first)…" | "…then profile "order" (best first)…" |
| K20 | `scripts/build-images.sh:2-3` (fix area: site pages fix (audit 005)) | "(a choice attributed to a person: AVIF with WebP fallback)" | Delete the parenthesis. |
| K21 | `scripts/trim-supertuxkart.py:42,47,57` | Lower-case fragments ("# library objects: keep…", "# music: keep menu + track music") | Sentence case: "# Library objects: keep the ones named in refs, then add their strings." "# Textures: keep files named in refs, with or without extension, and all XML." Delete the music line (the `want` set says it). |

Checked and clean: `_headers`, `robots.txt`, `game-packages.yml`, `zap.yml`, `zap-rules.tsv` (reason strings, not history), `dependabot.yml`, `package.mjs`, `check-deploy.mjs`, `static-server.mjs`, `serve-site.sh`, `serve-upstream.sh`, `update-engine.sh`, `engine-csp-hashes.py`, `repack-supertuxkart.sh`, `vite.config.ts`, `playwright.config.ts`, `config.ts`, `sentry-lite.ts`, `smoke.spec.ts`.

## Recommended to fix

1. B10 and B11 together: prune the cache, key on hashes, scan only on change. Cuts a 15-minute build to about 3 to 4.
2. B12: delete the 9 unused release assets and add the release-matches-catalog check.
3. B14 with B13: trim Sentry to what the About page says, set `release`, test the reporting path with a fake DSN.
4. B15: fresh ClamAV signatures (weekly scan) so the scan keeps meaning something.
5. B16: unit test for every profile against the guard patterns; start SuperTuxKart in the CSP test.
6. B17: type-check tests and configs.
7. B19: `shell: bash` defaults so failures stop the step.
8. K1 to K21.

## Recommended to skip

- B22 (artifact compression): saves 15 to 25 s; do it only while editing that step for another reason.
- B24 (Vite native loader): a warning today; fix with B17 when the Node tsconfig exists.
- B26: Dependabot handles it.
- Tightening the CSP to the single Sentry ingest host: see C24 in the security audit; low value while `script-src 'self'` holds.
- Moving game files to R2 or another host: Pages limits have wide headroom (134 of 20,000 files, largest piece 16 of 25 MiB).
- Removing `includeSubDomains` from HSTS: every `*.wasmr.pages.dev` address is HTTPS-only already (C26, rejected).

## Follow-up (2026-12-20)

Branch `fix/audit-hosting` (from `545a019`). Local proof: `npm ci --ignore-scripts && npm run check` passes (Biome clean on 46 files, both type-check projects clean, 46 unit tests in 11 files), `actionlint 1.7.7` with `shellcheck 0.12.0` reports nothing on the workflows. Browser tests need game files and Chrome; they run in CI.

| # | Status | What changed | Proof |
| --- | --- | --- | --- |
| B10 | Fixed | `package.mjs --hashes` writes the catalog's SHA-256 list; a clean scan is recorded in the Actions cache under that list plus the ClamAV image, and the scan is skipped when the record exists. The weekly scheduled run always scans and never deploys | `cb0d2c4`; unit test `test/package-script.test.ts` (`--hashes`); first CI runs: a PR that touches no package shows the scan step skipped |
| B11 | Fixed | Download cache keyed on the SHA-256 list (`game-files-<hash>`), `--prune` deletes cached files no catalog item names | `cb0d2c4`; unit test (`--prune` keeps a catalog file, deletes an unknown file and a `.part`) |
| B12 | Needs the maintainer (check added) | Deleting the 9 assets is a release change. A non-blocking build step now posts a warning for each release file no catalog item downloads | `f56b5ad`; logic checked locally with a sample asset list |
| B13 | Fixed in part | The reporting path is tested with the real SDK, a fake DSN and a capturing transport (unit test, not a browser test). The tested and deployed builds still differ by `VITE_SENTRY_DSN` and `VITE_RELEASE`: a DSN in the test build would send CI errors to the live Sentry project and contradict the "reports off" browser test | `f99a5fb`; `src/errors.test.ts` |
| B14 | Fixed | Breadcrumbs, Console, CultureContext and BrowserSession left out; `maxBreadcrumbs: 0`; `beforeSend` drops user, breadcrumbs and culture context and keeps only `?game=` in the address; `release` from `VITE_RELEASE` (commit SHA in the stage step); `tracesSampleRate` removed; page listeners only queue until the SDK loads, then are removed (one report per non-Error rejection); comment at the old line 43 now matches the code | `f99a5fb`; `src/errors.test.ts` (5 tests; removing the filter or the listener removal makes them fail, checked) |
| B15 | Fixed | The scan runs `freshclam` first and prints `clamscan --version`; on failure a push or PR warns and scans with the image's signatures, the weekly run fails. Dependabot for the image digest: skipped, Dependabot reads image digests from Dockerfiles, not from `run:` commands, and no Dockerfile is in scope | `048cc15`; inner script checked with `sh -n` and `shellcheck -s sh` (no Docker daemon on the audit machine) |
| B16 | Fixed | Unit test runs `guard.js` against `engineUrl()` of every profile; the CSP browser test runs for SuperTuxKart as well as Half-Life | `8f5fab0`; `src/profiles-guard.test.ts` (4 profiles pass, plus two cases proving a `;` and an over-long setup line fail) |
| B17 | Fixed | `tsconfig.node.json` (Node and DOM types) covers `e2e/`, `test/` and the configs; `npm run typecheck` runs both projects; `@types/node` added | `f240231`; `npm run typecheck` clean |
| B18 | Fixed in part | `retries: 1` in CI. The fixed waits stay: two of the three gate negative checks (nothing loads, nothing is sent), which need a wait | `97a0e3d` |
| B19 | Fixed | `shell: bash` defaults in `deploy.yml` and `game-packages.yml`; both `grep -q` pipes read a captured value; cleanup sorts by `created_on`, fails on an empty list or failed delete, prints `found N, kept M` | `8298cfb`; actionlint clean; cleanup logic run locally with a stubbed `curl` (kept the 3 newest by date, and a failing first page fails the step) |
| B20 | Fixed | Build job read-only; separate publish job with `contents: write`, only on `main`; `showcase` condition removed | `4eca004`; actionlint clean |
| B21 | Fixed | `cancel-in-progress` for pull requests only | `f56b5ad` |
| B22 | Fixed | `compression-level: 0` on the site artifact | `f56b5ad` |
| B23 | Fixed | `.xml` content type; undecodable path answers 400 | `7ad5f07`; `test/static-server.test.ts` |
| B24 | Fixed | `import.meta.dirname`, `./src/version.ts`; the Vite warning is gone | `f240231`; `vite build` prints no config warning |
| B25 | Needs a repository setting | Required status checks are a GitHub ruleset setting | none |
| B26 | Fixed | TypeScript 7.1.2; lint, types, units and a production build pass | `a85e26a` |
| K1, K2, K4, K5, K6, K7, K8, K11, K12, K21 | Fixed | Comment-only commit | `aeeee4b`; a script over `git diff -U0` shows every changed line is blank or a comment |
| K3, K9 | Fixed | Rewritten with the code they describe | `048cc15`, `f99a5fb` |
| K10 | Kept | Matches what is sent after B14 | none |
| K13 to K20 | Other fix areas | `guard.js`, `sw.template.js`, `play.ts`, `device.ts`, `styles.css`, `images.ts`, `library.ts`, `build-images.sh` | none |
