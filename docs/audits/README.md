# Audits

Every audit of the project, in order. Each one lists its scope, measures before it judges, numbers its findings with file and line evidence, and ends with a follow-up table that records what was fixed and how the fix was proven. The method is described in [engineering process](../process.md).

File paths inside an audit are as they were at the audited commit. Documents that an audit cites under `records/`, `anti-slop/` or the repository root (`DESIGN.md`, `BUILD-PLAN.md`, `browser-game-runtime-plan.md`) now live under `docs/`; `docs/how-it-was-built.md` is now [`docs/process.md`](../process.md). Rule codes such as R-37 refer to the public [antislop rule set](https://github.com/miqdadbadjuber/anti-slop).

| Audit | Date | Scope | Findings | Status |
| --- | --- | --- | --- | --- |
| [001 UI](001-ui.md) | 2026-12-19 | Library and play screen | 18 (5 high, 5 medium, 8 low) | All 18 fixed; favicon and app icons followed with the logo on 2026-12-20 |
| [002 UI delivery check](002-ui-delivery-check.md) | 2026-12-19 | Living room redesign against the delivery checklist | 5 fixed during the check; every hard-gate item passes | Closed; service-worker flows left to the browser tests |
| [003 Frontend](003-frontend.md) | 2026-12-19 | Performance, images, service worker updates, tooling | 12 (4 high, 5 medium, 3 low) | 10 fixed, 1 accepted, 1 moved to audit 004 (CSP, fixed there) |
| [004 Backend](004-backend.md) | 2026-12-19 | Headers, CSP, caching, Pages limits, deploy path | 9 (2 high, 4 medium, 2 low, 1 info) | 8 fixed or built, 1 accepted (inline styles) |
| [Security 001](security-001.md) | 2026-12-19 | Engine page, site, service worker, CI/CD, headers, git history | 15 candidates: 8 confirmed (1 medium, 4 low, 3 info), 7 rejected; 3 notes | All confirmed items and notes fixed |
| [005 Site pages](005-site-pages.md) | 2026-12-20 | Library, game, Storage and About pages, styles, copy, comments | 37 (5 high) across UI, frontend, copy and comments | Most fixed on `fix/audit-pages`; art, 404/offline page and theme colour items skipped; favicon done later with the logo; 2 handed to the player fix |
| [006 Player](006-player.md) | 2026-12-20 | Play page, controller, saves, storage, service worker, guard, comments | 48: P1 to P19, S-P1 to S-P5, K1 to K24 | Most fixed on `fix/audit-player`, unit tests 31 to 55; P13 and P14 need a manual macOS check |
| [007 Backend](007-backend.md) | 2026-12-20 | Hosting, CI, packaging, release mirror, Sentry, local server, comments | 38: B10 to B26, K1 to K21 | Most fixed on `fix/audit-hosting`; B12 and B25 need the maintainer |
| [Security 002](security-002.md) | 2026-12-20 | Surfaces added since security 001 | 20 candidates: 5 confirmed (3 low, 2 info), 4 to validate, 11 rejected | 8 fixed; C18 and C24 need a repository or Sentry setting |
| [008 Docs](008-docs.md) | 2026-12-20 | Documentation hygiene, licences, evidence | 35: H1 to H13, L1 to L12, R1 to R10 | Hygiene and docs items fixed on `fix/audit-docs`; licence items open (see the follow-up) |

## Tools

- [`tools/comments_only.py`](tools/comments_only.py): exits 0 when a commit changes comments only. It strips comments from both versions of every changed file and compares the code that is left. Used as proof for the comment-only commit in audit 005; audits 006 and 007 checked theirs with a line filter over `git diff -U0`.
