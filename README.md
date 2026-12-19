# wasmr

Play classic Windows PC games in your browser. Open a link, press Play, and the game streams, installs into the browser and starts. Nothing to download or set up.

**Play: [wasmr.pages.dev](https://wasmr.pages.dev)**

![The wasmr library with Half-Life: Uplink selected](docs/library.jpg)

## Games

| Game | Edition | First download |
| --- | --- | --- |
| Half-Life: Uplink | Standalone mission (1999) | 268 MB |
| Max Payne | Demo (2001) | 353 MB |
| Need for Speed: Hot Pursuit 2 | Demo (2002) | 594 MB |

Each figure includes the 217 MB Windows runtime that every game shares, so a second game downloads less. Installed games start without downloading again.

**Browser:** a recent Chrome, Edge or Brave on a desktop or laptop. Firefox, Safari, phones and private windows are not supported yet.

**Controllers:** Xbox, PlayStation and most other controllers work. Each game has a default layout, and you can change the buttons on its page.

**Saves:** export one game's saves from its page, or back up all of them from the Storage page. Import them on any computer to carry on.

## How it works

- **[Boxedwine](https://github.com/danoon2/Boxedwine)**, compiled to WebAssembly, runs a small Linux with [Wine](https://www.winehq.org/), which runs the Windows game. Its JIT turns x86 code into WebAssembly as the game runs.
- **Pieces, not one big file.** Each game and the Windows runtime are split into 16 MiB pieces (`scripts/package.mjs`). The browser downloads three at a time and checks each one against its SHA-256. It keeps finished pieces, so a dropped connection resumes where it stopped, then joins them back together.
- **Installed in the browser.** Joined files live in Cache Storage. A service worker hands them to the engine, so the next visit starts at once. Saves stay in the browser's IndexedDB.
- **Easy on the computer.** The game pauses when its tab has been hidden for 30 seconds, or after 5 minutes without input.
- **Hosting.** The site is fully static on Cloudflare Pages: no server code and no accounts. Response headers, including the security policy, live in [`web/public/_headers`](web/public/_headers).

## Develop

Needs Node.js 24 and Google Chrome.

```bash
cd web && npm ci
```

```bash
scripts/serve-site.sh
```

This serves the site at http://127.0.0.1:8080 with the same files and headers as production. The first run looks for the game files in `runtime/downloads` and `games/reference`. Fetch them from boxedwine.org once with:

```bash
node scripts/package.mjs --download
```

| Command (in `web/`) | What it runs |
| --- | --- |
| `npm run check` | Biome lint, TypeScript, Vitest unit tests |
| `npm run e2e` | Playwright tests in Chrome: library, game page, downloads (cold, interrupted, warm), offline page, security policy |
| `npm run format` | Biome formatting |

## Deploy

Every push to `main` runs [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):
1. Checks.
2. Downloads and verifies the game files.
3. Runs the browser tests.
4. Checks Cloudflare Pages' limits (`scripts/check-deploy.mjs`).
5. Deploys with Wrangler.

Pull requests run the same checks without deploying.

## Error reports (optional)

Error reports go to [Sentry](https://sentry.io), and only when a DSN is set. Without one, nothing is sent and the Sentry code is never downloaded. To turn reports on:
1. Create a Sentry project (platform: Browser JavaScript).
2. In its settings, turn on **Prevent storing of IP addresses**.
3. Copy the project's DSN.
4. On GitHub, add it as a repository **variable** (not a secret) named `SENTRY_DSN`, then redeploy.

The About page then tells players what is sent.

## Project layout

```text
web/          site: library, game page, storage page, player (TypeScript, Vite)
profiles/     one JSON file per game: launch settings, art, requirements, checksums
engine/jit/   Boxedwine WebAssembly build (GPL-2.0, see its README)
scripts/      packaging, staging, deploy checks, local server
records/      test notes and decisions from each phase
```

## Licenses and credits

- wasmr's own code is licensed under the [GNU GPL v2](LICENSE).
- The Boxedwine engine in `engine/jit/` is GPL v2. See its [README](engine/jit/README.md) for the source.
- The games, their names, and the box and key art belong to their rights holders (Valve; Remedy Entertainment and Rockstar Games; Electronic Arts). They are not covered by this repository's license. The game files are the freely distributed demo and mission releases published by the Boxedwine project. Each image's source is credited on its game page.
- Type: [Bricolage Grotesque](https://github.com/ateliertriay/bricolage) (SIL Open Font License).

If you hold rights to a game listed here and want it removed, open an issue and it will be taken down.
