# Decisions

One file per deliberate choice: context, the decision, the options considered with what each would affect, the consequences and the source. A decision that replaced an earlier one says so in its status line. The "Audit 008" column maps each file to the decision list in [audit 008](../audits/008-docs.md), where the sources were first collected.

| # | Decision | Date | Audit 008 |
| --- | --- | --- | --- |
| [01](01-upstream-engine.md) | Upstream Boxedwine `c2136e3a`, unmodified, built with Emscripten 5.0.7 | 2026-12-19 | D1, D2 |
| [02](02-hosting.md) | Cloudflare Pages free plan at `wasmr.pages.dev`; R2 only if needed | 2026-12-19 | D3 |
| [03](03-pieces.md) | 16 MiB pieces, 3 parallel, joined in the browser | 2026-12-19 | D4 |
| [04](04-ci-and-deploy.md) | GitHub Actions and Wrangler; secret-free build job, separate deploy job; keep 3 deployments | 2026-12-19 | D5, D9 |
| [05](05-game-files-outside-git.md) | Game files outside git, SHA-256 pinned, release mirror first | 2026-12-19 | D6 |
| [06](06-committed-engine-build.md) | Engine build committed with `SHA256SUMS` | 2026-12-19 | D7 |
| [07](07-engine-guard.md) | Engine page guard added at staging | 2026-12-19 | D8 |
| [08](08-pause-and-idle.md) | Pause after 30 s hidden or 5 min idle; never unload | 2026-12-19 | D10 |
| [09](09-visual-direction.md) | Living room direction, dark theme | 2026-12-19 | D11, D14 |
| [10](10-typeface.md) | Bricolage Grotesque, self-hosted | 2026-12-19 | D12 |
| [11](11-accent-per-game.md) | Accent colour per game, white text at 4.5:1 | 2026-12-19 | D13 |
| [12](12-responsive-images.md) | AVIF with WebP fallback at responsive widths | 2026-12-19 | D15 |
| [13](13-update-prompt.md) | "New version, Reload" prompt; never interrupt a running game | 2026-12-19 | D16 |
| [14](14-content-security-policy.md) | Two enforced CSPs | 2026-12-19 | D17 |
| [15](15-test-and-lint-tools.md) | Vitest, Playwright, Biome | 2026-12-19 | D18 |
| [16](16-no-jit-cache.md) | Empty JIT cache files; no recorded cache | 2026-12-19 | D19 |
| [17](17-catalogue.md) | Four good-looking games, best first; OpenArena parked | 2026-12-20 | D20, D21 |
| [18](18-supertuxkart-trim.md) | SuperTuxKart trimmed to one track and four karts | 2026-12-20 | D22 |
| [19](19-legal-sources-only.md) | Only legally hostable games | 2026-12-19 | D23 |
| [20](20-error-reports.md) | Opt-in, minimal error reports | 2026-12-19 | D24 |
| [21](21-no-click-to-play.md) | No "Click to play" overlay | 2026-12-20 | D25 |
| [22](22-browser-support.md) | Desktop Chromium browsers first | 2026-12-19 | D26 |
| [23](23-controller.md) | Controller through the Gamepad API, per-game layouts | 2026-12-19 | D27 |
| [24](24-ci-speed-score.md) | Fixed processor score in browser tests | 2026-12-19 | D28 |
| [25](25-screen-shaped-resolution.md) | Start games at the screen's shape | 2026-12-20 | – |
| [26](26-streaming-buffers.md) | Fresh memory for streamed graphics buffers; solo SuperTuxKart race | 2026-12-20 | – |
| [27](27-windows-tests-in-deploy.md) | Windows browser tests gate every deploy, one at a time | 2026-12-20 | – |
| [28](28-frame-rate-metric.md) | Frame rate counts frames the game drew | 2026-12-20 | – |
| [29](29-scope.md) | Windows games through wasmr's own engine; no native ports | 2026-12-20 | – |
| [30](30-people-decide-and-test.md) | People decide and play-test; AI tools build and prove | 2026-12-20 | – |

Where more than one standard option exists, the choice and its reason are recorded here before the code changes.
