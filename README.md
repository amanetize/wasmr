<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-for-dark.svg" />
  <img src="docs/images/logo-for-light.svg" alt="wasmr logo" width="120" />
</picture>

# wasmr

wasmr runs real Windows PC games in the browser. Open a link, press Play, and the game downloads, installs into the browser and starts, with nothing to install on the computer. The games run on the visitor's own machine through [Boxedwine](https://github.com/danoon2/Boxedwine), an x86 emulator compiled to WebAssembly, and [Wine](https://www.winehq.org/).

**Play: [wasmr.pages.dev](https://wasmr.pages.dev)**

![The wasmr library with SuperTuxKart selected](docs/images/library.jpg)

## How this was engineered

Built with AI coding tools under a fixed process, applied to each component (UI, frontend, player, backend and hosting, storage and saves, documentation). Each stage leaves an artifact ([engineering process](docs/process.md)):

1. **Research** before design: sources and findings ([research](docs/research.md)).
2. **Plan in phases**, each with a "done when" test ([plan](docs/plan.md)).
3. **Decide deliberately:** where more than one option exists, a person chooses after the options and their impact are laid out; each choice is recorded with its reason, including what was rejected ([decisions](docs/decisions/README.md)).
4. **Build in phases**, in small pull requests ([architecture](docs/architecture.md)).
5. **Measure the right thing:** dated numbers with their conditions ([results](docs/results.md)).
6. **Gate every deploy** on unit tests and browser tests in Chrome on Linux and in Chrome and Edge on Windows ([decision 27](docs/decisions/27-windows-tests-in-deploy.md)).
7. **Play-test by hand** and fix until the games play well ([decision 30](docs/decisions/30-people-decide-and-test.md)).
8. **Audit each component**, then **audit security** with a separate verifier pass ([audits](docs/audits/README.md)).

## What runs where

Boxedwine and Wine run the games. Boxedwine provides the x86 emulator and its JIT, which turns x86 code into WebAssembly as the game runs, a small Linux with Wine that runs the Windows program, and the browser bridges for graphics, sound, input and file storage. wasmr uses the engine unchanged (commit `c2136e3a`) and builds everything around it:

- packaging: each game and the Windows runtime split into 16 MiB pieces, each checked against its SHA-256, downloaded three at a time and resumed after an interruption;
- the service worker and caches that keep the engine and games in the browser;
- the player: loading stages, pause when hidden or idle, mute, fullscreen, mouse capture, and controller support with per-game layouts and remapping;
- a guard on the engine page, so it runs only inside the player and only with the settings the player sends;
- saves export, import and full backup;
- the site: library, game pages, Storage and About pages, and a device check;
- the unit and browser tests, and the CI that verifies, scans and deploys every file.

Details and a diagram: [architecture](docs/architecture.md).

## Games

Best first. Every game shares the 217 MB Windows runtime, which downloads once; each game then adds its own files.

| Game | Edition | Own download | Controller |
| --- | --- | --- | --- |
| SuperTuxKart | 1.5 (2025), one track, solo race, open source | 95 MB | Yes (tested with a simulated controller) |
| Max Payne | Demo (2001), at your screen's shape (1024x768, 1280x800 or 1280x720) | 136 MB | Yes (tested with a simulated controller) |
| Half-Life: Uplink | Standalone mission (1999), 1024x768 | 52 MB | Yes (tested with a simulated controller) |
| Caesar III | Demo (1998) | 18 MB | Mouse only |

The games tried and rejected, each with its reason, are in [decision 17](docs/decisions/17-catalogue.md).

## Results

Measured, dated and sourced in [docs/results.md](docs/results.md). A few of them:

- Tests: 91 unit tests and 34 browser test runs in 7 files on Linux, plus 38 runs in Chrome and Edge on Windows.
- A hidden game pauses after 30 s: Max Payne dropped from 105% CPU to 4.7% (2026-12-19).
- Deployed site: 134 files, 502 MiB, largest file 16 MiB against Pages' 25 MiB limit (deploy run 29, 2026-12-20).
- Two security audits, each with a separate verifier pass. Audit 001: 8 of 15 candidates confirmed, all fixed. Audit 002: 5 of 20 confirmed, all fixed; two hardening items wait on a repository or Sentry setting ([audits](docs/audits/README.md)).

Runs in Chrome and Edge on Windows, checked in CI on every change. Speed is measured on a Mac only. Per-game warm starts on a low-end Intel Mac in Brave: 37 s (Caesar III) to 118 s (SuperTuxKart). SuperTuxKart's solo race draws about 40 game frames a second there; the other games' frame rates are still to be measured as game frames ([decision 28](docs/decisions/28-frame-rate-metric.md)). The full table is in [results](docs/results.md).

## Documentation

| Document | What it holds |
| --- | --- |
| [Architecture](docs/architecture.md) | Components, data flow, hosting and CI |
| [Engineering process](docs/process.md) | The stages, the audit and security method, how AI tools are used and checked |
| [Results](docs/results.md) | Every measured number with its date, conditions and source |
| [Decisions](docs/decisions/README.md) | One record per deliberate choice: context, options, reason, consequences |
| [Audits](docs/audits/README.md) | UI, frontend, backend, security and documentation audits with follow-ups |
| [Credits and licences](docs/credits-and-licences.md) | Where every hosted file comes from and its terms |
| [Design](docs/design.md), [plan](docs/plan.md), [research](docs/research.md) | Visual direction, build plan and checklist, research before the build |

## Run it locally

Needs Node.js 24 and Google Chrome.

```bash
(cd web && npm ci)
node scripts/package.mjs --download   # once: fetch the game files and check their SHA-256
scripts/serve-site.sh
```

This serves the site at http://127.0.0.1:8080 with the same files and headers as production (`web/public/_headers`).

| Command (in `web/`) | What it runs |
| --- | --- |
| `npm run check` | Biome lint, TypeScript, Vitest unit tests |
| `npm run e2e` | Playwright tests in Chrome: pages, downloads (cold, interrupted, warm), saves, controller, offline page, security policy |
| `npm run format` | Biome formatting |

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml): checks, download and verification of the game files, a malware scan, browser tests on Linux and, in Chrome and Edge, on Windows, a check against Cloudflare Pages' limits, and a deploy with Wrangler. Pull requests run the same checks without deploying.

### Error reports (optional)

Error reports go to [Sentry](https://sentry.io), and only when a DSN is set at build time. Without one, nothing is sent and the Sentry code is never downloaded. To turn reports on: create a Sentry project (Browser JavaScript), turn on **Prevent storing of IP addresses**, and add its DSN as a GitHub repository **variable** (not a secret) named `SENTRY_DSN`, then redeploy. The About page lists what is sent.

## Project layout

```text
web/          site: library, game page, Storage page, About page, player (TypeScript, Vite)
profiles/     one JSON file per game: launch settings, art, requirements, checksums
engine/jit/   Boxedwine WebAssembly build (GPL-2.0, see its README)
scripts/      packaging, staging, deploy checks, local server, icons
tools/deploy/ Wrangler, locked for the deploy job
docs/         architecture, results, decisions, audits, credits
.github/      CI workflows, issue and pull request templates
```

## Licence and takedown

- wasmr's own code is licensed under the [GNU GPL v2 only](LICENSE).
- The Boxedwine engine in `engine/jit/` is GPL-2.0; its [README](engine/jit/README.md) links the source.
- SuperTuxKart is open source: code under GPL-3.0-or-later, art under CC BY-SA. The other three games are freely distributed demos, hosted as the Boxedwine project repackaged them; their names and art belong to their rights holders. Sources and terms for every file: [credits and licences](docs/credits-and-licences.md).
- Type: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL Open Font License).

If you hold rights to a game listed here and want it removed, open a "Removal request" issue and it will be taken down.
