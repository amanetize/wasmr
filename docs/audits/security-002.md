# Security audit 002 (2026-12-20)

**Method:** same as audit 001.
1. Map the attack surface added since audit 001.
2. Hunt candidates across the coverage ledger.
3. A separate verification pass re-reads every cited line, runs what can be run locally, and tries to disprove each candidate.

Each record is **confirmed**, **needs validation** or **rejected**. Only confirmed records carry a severity. Candidate numbers continue from audit 001 (C1 to C15).

**Scope:** the surfaces added or changed since audit 001: Sentry error reporting, the `game-files` release mirror, the Game packages workflow and the SuperTuxKart repack and trim scripts, the HSTS header, sitemap generation, dependencies, and the guard's handling of the new launch settings. Re-checked: C1/C2 with the four current profiles, N2, and the breadth of the CSP browser test. Out of scope: Boxedwine internals (`engine/jit/**`, frozen upstream).

**Commit:** `545a019` (main). **Tools:** local build and server on 127.0.0.1, Node simulation of `catalog.ts` against `guard.js`, `@sentry/browser` 11.28.0 source in `node_modules`, `actionlint` 1.7.7, `shellcheck` 0.12.0, `npm audit`, read-only GitHub API (Actions runs, jobs, logs, release assets, rulesets).

**Limits:** the live site and the repository's environment and secret settings could not be read from the audit machine. Records that depend on them are marked needs validation.

## Coverage ledger

Rows from audit 001 are unchanged unless marked "re-checked".

| Surface | Boundary | Attack class | Status |
| --- | --- | --- | --- |
| Engine page URL parameters | Link from anyone → wasmr origin | HTML and config injection | Re-checked with current profiles: C22 rejected (C1, C2 stay closed) |
| Site URL parameters (`?game`, `?debug`) | Link → site pages | DOM XSS | Covered: C11 rejected |
| Service worker | Network → cached code | Stale or poisoned cache | Covered: C3, C13 |
| Game downloads in the browser | CDN → browser storage | Integrity | Covered: C6, C7 rejected |
| Hosting headers | Other origins → site | CORS, framing, CSP | Covered: C12, N3. HSTS added: C26 rejected |
| Old deployments | Old versions → users | Exposure | Covered: C4. Cleanup failure mode: C27 |
| CI/CD deploy path | Dependencies and PRs → deploy token | Supply chain, injection | Covered: C8, C9, C10. Re-checked: C18 (N2), C33, C34 |
| Committed engine build | Developer machine → users | Provenance | Covered: C5 |
| Browser storage values | User → site | Robustness | Covered: C14 |
| Git history | Repo → public | Leaked secrets | Covered: C15; TruffleHog runs on every push |
| **Error reports (Sentry)** | Visitor's browser → Sentry | Over-collection, disclosure, abuse | **New:** C16, C24, C30 |
| **Release mirror (`game-files`)** | GitHub release → CI → site | Substituted files | **New:** C20 rejected |
| **Game packages workflow** | Third-party installer → release (write token) | Supply chain, privilege | **New:** C19, C21 rejected |
| **Malware scan** | Third-party game files → site | Stale detection | **New:** C17 |
| **Sitemap generation** | Profiles → `sitemap.xml` | XML injection | **New:** C28 rejected |
| **Scanner rule sources** | Registries → CI | Unpinned inputs | **New:** C31 rejected |
| **Local tooling** | Developer machine | Local DoS | **New:** C25 |
| **CSP browser test breadth** | Profiles → engine page under CSP | Untested launch settings | **New:** C29 |

## Attack surface added since audit 001

- **Sentry.** `web/src/errors.ts` lazy-loads `@sentry/browser` (`sentry-lite.ts`) on five pages when `VITE_SENTRY_DSN` is set at build time. The DSN is a public repository variable. Site CSP `connect-src` allows `*.ingest.sentry.io`, `*.ingest.us.sentry.io` and `*.ingest.de.sentry.io`; the engine page allows only `'self'`.
- **Mirror.** `deploy.yml:70` sets `WASMR_MIRROR` to this repository's `game-files` release. `scripts/package.mjs:56-75` tries the mirror, then the profile's `source`, then checks size and SHA-256.
- **Game packages.** `.github/workflows/game-packages.yml` downloads the SuperTuxKart 1.5 installer from GitHub, repacks it with 7-Zip, Python and ImageMagick, and uploads the zip to the release with `contents: write`.
- **New launch settings.** SuperTuxKart passes `--render-driver=directx9 --screensize=1024x768 -N --track=lighthouse --laps=3 --kart=tux --ai=suzanne,wilber,puffy` with `scale=smooth`; Max Payne uses a `cmd /c` setup line of 760 characters.

## Confirmed

| # | Severity | Finding | Observed result | Fix area |
| --- | --- | --- | --- | --- |
| C16 | Low | **Error reports carry more than the About page discloses.** Default integrations stay on (`@sentry/browser` `sdk.js:22-35`, not filtered in `errors.ts:36-48`): Breadcrumbs (clicks as element selectors, navigations, fetch URLs, console warnings) and CultureContext (locale and time zone, `culturecontext.js:22-23`). The About text (`about.ts:30`) lists only what failed, the game, the step, the browser and the device check | Locale and time zone, plus a short trail of page activity, go to a third party without being disclosed. No identifiers: `userInfo: false` makes the SDK send `infer_ip: "never"` (`client.js:29-33`), `beforeSend` deletes `user` and request headers | Backend fix (audit 007) (`errors.ts`); site pages fix (audit 005) (`about.ts`) if breadcrumbs are kept |
| C17 | Low | **Malware signatures are frozen by the image digest.** `deploy.yml:80` runs `clamscan` directly in `clamav/clamav:stable@sha256:46eb…`; no `freshclam` runs (run 29 log: pull, then scan summary). Dependabot covers npm and `github-actions` only, so the digest never moves | The scan reports clean against a signature set that ages every week. The scanned files are themselves pinned by SHA-256, so the exposure is limited to malware that was already inside a pinned file and is detected only by newer signatures | Backend fix (audit 007) |
| C19 | Info | **Game packages workflow grants write for the whole job and publishes from non-main refs.** `game-packages.yml:24-25` `contents: write` on the job that runs 7-Zip, Python and ImageMagick on the installer; `:44` publishes from `main`, any manual run, or any `showcase*` branch. The STK asset was uploaded from `showcase` (run 1, 01:39 UTC) | Least-privilege gap only. Anyone who can push a branch already has write access; the installer is pinned (`repack-supertuxkart.sh:8,12`); a new asset is used only after a reviewed profile pins its hash; existing names are never replaced (`:48-52`) | Backend fix (audit 007) |
| C25 | Info | **Local server exits on a malformed address.** `static-server.mjs:89` `decodeURIComponent` throws inside the async handler; `curl http://127.0.0.1:8199/%E0%A4%A` stopped the server (`URIError: URI malformed`) | Local only; the server binds 127.0.0.1 by default and production is Pages | Backend fix (audit 007) |
| C27 | Low | **Old-deployment cleanup can fail without an error.** Steps run as `bash -e` without `pipefail` (run 29 log). At `deploy.yml:172` a failing `curl -fsS` gives `jq` empty input, `batch` is empty, the loop breaks, and the step passes having deleted nothing | Old deployments, each a separate public origin with its old engine (C4), would accumulate with a green run. Not observed; run 29 deleted one and kept three | Backend fix (audit 007) |

## Needs validation

| # | Candidate | What was checked | What would settle it | Fix area |
| --- | --- | --- | --- | --- |
| C18 | **N2 re-check: production deploys from a branch that edits the workflow.** `deploy.yml:108,118` restrict upload and deploy to `refs/heads/main`, so a manual run from another branch with the committed workflow does not deploy (N2 closed for that case). A branch that edits `deploy.yml` to drop the condition and is then run with `workflow_dispatch` would use its own workflow file. Only a branch rule on the `production` environment stops that | The environment API returned "not permitted" from the audit machine. The `main` ruleset has only `deletion` and `non_fast_forward` | In Settings → Environments → production, confirm "Deployment branches and tags: main only" (and, optionally, a required reviewer). If set, record N2 as fully closed; if not, set it | Repository settings |
| C24 | **Public DSN accepts events from anywhere; CSP allows any Sentry org.** The DSN is public by design. Site CSP allows three ingest wildcards, so a script on the site could post to any Sentry organization | `script-src 'self'` and no known XSS make the CSP part theoretical. Whether the Sentry project restricts "Allowed Domains" and has a rate limit is a dashboard setting | In Sentry → Project settings → Client Keys / Security: set Allowed Domains to `wasmr.pages.dev` and a per-key rate limit. Optionally narrow `connect-src` to `https://o4512630022144000.ingest.de.sentry.io` | Sentry settings; backend fix (audit 007) for `_headers` |
| C29 | **CSP test covers one game.** `security.spec.ts:19` plays only Half-Life. SuperTuxKart (`app` mount, new arguments, smooth scaling) and Max Payne (760-character `cmd` line) never start under the production CSP in CI | A Node simulation of `catalog.ts:69-89` against `guard.js:10-22` shows all four profiles pass the guard today. No CI test keeps it so | Add the profile-vs-guard unit test and a SuperTuxKart run of the CSP test (backend B16). If both pass, close | Backend fix (audit 007) (`security.spec.ts`); player fix (audit 006) (`guard.js`, `catalog.ts`) |
| C30 | **Sentry SDK changes could start new collection unnoticed.** `errors.ts` relies on SDK defaults for everything not listed; a minor SDK update can add integrations or `dataCollection` keys with default `true` (the SDK's own `ExhaustiveDataCollection` type exists for this) | `@sentry/browser` is `^11.28.0` and the grouped Dependabot PR would take minors | Type the option with `satisfies ExhaustiveDataCollection` so a new key breaks the build, and add the envelope test (backend B13) | Backend fix (audit 007) |

## Rejected

| # | Candidate | Why rejected |
| --- | --- | --- |
| C20 | **A swapped mirror asset reaches players.** Anyone with write access, or a compromised release, replaces a file in `game-files` | `package.mjs:89-92` checks size and SHA-256 against the committed profile before splitting, whichever URL answered; the browser then checks every piece against the manifest built from those bytes. A swapped file fails the deploy. The mirror URL comes from `github.repository`, not from PR input |
| C21 | **Unpinned SuperTuxKart installer.** `game-packages.yml:28,39` downloads by URL with no hash | `repack-supertuxkart.sh:8,12` checks the installer against a pinned SHA-256 before extracting (`sha256sum -c`, under `set -e`). The output zip is pinned again in `profiles/supertuxkart.json` |
| C22 | **Guard bypass through the new launch settings.** The STK arguments or the Max Payne `cmd` line need looser patterns | Simulated `engineUrl` for all four profiles against `ALLOWED`: every key passes with the patterns unchanged. The framing check (`guard.js:31-37`), the dropping of unknown keys (`:41-46`) and the `app`/`overlay` exclusivity (`:47`) are unchanged; the C1/C2 browser tests passed in run 29 |
| C26 | **HSTS `includeSubDomains` breaks a subdomain.** | Every `*.wasmr.pages.dev` address (deployments, previews) is served over HTTPS only by Pages, and `.dev` is HSTS-preloaded, so the header changes nothing for any reachable name. No `preload` token is sent, which is right for a `pages.dev` subdomain |
| C28 | **Sitemap XML injection from a profile id.** | `vite.config.ts:38-43` reads ids from committed profiles, `encodeURIComponent`s them and escapes `&`. Profiles are repository content, reviewed like code |
| C31 | **Semgrep rules fetched unpinned from the registry.** `security.yml:34` uses `p/javascript` and others | The rules only read the checkout; the job's write permission is `security-events` for SARIF upload. A changed rule set can cause noise or misses, not a compromise. The scanner image itself is pinned by digest |
| C33 | **Script injection in workflows.** | No `github.event.*` or other attacker-controlled expression is used in a `run:` block. `github.repository`, `github.ref`, secrets and variables reach scripts through `env:` |
| C34 | **Actions cache poisoning from a PR.** A PR saves a cache that main later restores | Caches saved on PR refs are scoped to that ref and are not restored on `main`. Restored files are re-verified by size and SHA-256 (`package.mjs:89-92`) before use, so even a poisoned entry would fail the build |
| C35 | **Sentry receives the IP address.** | With `dataCollection.userInfo: false` the SDK sets `sdk.settings.infer_ip = "never"` (`@sentry/browser` `client.js:29-33`), so Sentry doesn't derive the IP, and `beforeSend` removes `event.user`. The About page's "IP address is not stored" holds without a project setting |
| C36 | **BrowserSession sends a request on every page view.** | Sessions are dropped client-side when no `release` is set (`@sentry/core` `chunks/fetch.js:962-964`), and none is set. This changes if a release is added, so backend B14 removes the integration at the same time |
| C37 | **Dependency vulnerabilities.** | `npm audit` reports 0 in `web` and in `tools/deploy`. All direct dependencies are at the latest release except TypeScript (7.0.2, latest 7.1.2), a build-time tool |

## Recommended to fix

1. C16: filter Breadcrumbs, CultureContext and BrowserSession in `errors.ts` (or disclose them on the About page), with the envelope test from backend B13.
2. C18: confirm, or set, the `production` environment's main-only branch rule. This is the control that actually closes N2.
3. C17: run `freshclam` before scanning, or schedule a weekly scan with fresh signatures and bump the digest monthly.
4. C27: `shell: bash` defaults so the cleanup step fails loudly.
5. C29: the profile-vs-guard unit test, plus SuperTuxKart in the CSP test.
6. C24: set Allowed Domains and a rate limit on the Sentry key.

## Recommended to skip

- C19: split the Game packages workflow only as part of backend B20; the risk needs an account that already has write access.
- C25: fix with backend B23; local only.
- C30: worth doing with C16, but on its own it guards against a future change, not a current one.
- Narrowing `connect-src` to the single Sentry host (part of C24): low value while `script-src 'self'` holds and no XSS is known.

## Follow-up (2026-12-20)

Branch `fix/audit-hosting` (from `545a019`). Details and proof per commit are in the backend audit's follow-up table.

| # | Status | What changed | Proof |
| --- | --- | --- | --- |
| C16 | Fixed | Breadcrumbs, Console, CultureContext and BrowserSession integrations left out, breadcrumbs capped at zero, `beforeSend` removes user, breadcrumbs and culture context and keeps only the game id in the address. What is sent now matches the About page | `f99a5fb`; `src/errors.test.ts` runs the real SDK with a fake DSN and a capturing transport |
| C17 | Fixed | `freshclam` before every scan; the weekly scheduled run requires a successful update. Image digest bumps by Dependabot: not possible from a `run:` command | `048cc15` |
| C18 | Needs a repository setting | Settings → Environments → production: deployment branches "main only" | none |
| C19 | Fixed | Build job read-only; publish job alone has `contents: write` and runs only on `main` | `4eca004` |
| C24 | Needs a Sentry setting | Sentry → Client Keys: Allowed Domains `wasmr.pages.dev` and a rate limit. Narrowing `connect-src` left as recommended to skip | none |
| C25 | Fixed | Undecodable path answers 400; the server keeps running | `7ad5f07`; `test/static-server.test.ts` |
| C27 | Fixed | `shell: bash` (pipefail) defaults; cleanup fails on an API failure, an empty list or a failed delete | `8298cfb` |
| C29 | Fixed | Profile-vs-guard unit test over every profile; CSP browser test also starts SuperTuxKart | `8f5fab0` |
| C30 | Fixed | `dataCollection` lists every key with `satisfies ExhaustiveDataCollection`, so an SDK update adding a key fails the build | `f99a5fb`; `npm run typecheck` |
| C36 | Fixed with C16 | BrowserSession removed before `release` was added, so no session request per page view | `f99a5fb` |
