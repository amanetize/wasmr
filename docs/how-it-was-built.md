# How it was built

wasmr was built between 2026-12-18 and 2026-12-20. This page describes the order of work, the method used at each step, how AI coding tools were used and checked, and what was tried and dropped. The evidence for each step is linked: [results](results.md) for numbers, [decisions](decisions/README.md) for choices, [audits](audits/README.md) for findings and their fixes.

## Phases

| Phase | Goal | Outcome |
| --- | --- | --- |
| 0. Setup | Pinned toolchain and upstream source | Emscripten 5.0.7 and Boxedwine `c2136e3a`, recorded with checksums (2026-12-19) |
| 1. Reproduce upstream | Build the unmodified engine and run upstream's System Shock 2 demo check | Built in 61 s; the demo reached its 3D level; mouse capture passed by hand ([results](results.md)) |
| 2. Choose games | Test a shortlist for graphics, speed and licence | Max Payne, Half-Life and Need for Speed ran; OpenArena never drew a frame ([decision 17](decisions/17-catalogue.md)) |
| 3. Packaging | Get large files past the 25 MiB file limit | 16 MiB checked pieces with resume ([decision 03](decisions/03-pieces.md)) |
| 4. Saves | Keep saves per game, with backup | Engine's IndexedDB storage, plus export, import and full backup |
| 5. Website | Library, game page, player, device check, pause | Living room design, controller support, About page, Storage page |
| 6. Deploy | Public link | Live at https://wasmr.pages.dev, deployed by CI on every push to `main` |
| 7. More games | Prove the runtime is reusable | Twelve games, then SuperTuxKart 1.5 (2025), then a cut to four good-looking ones |

The full plan, with the checklist used for the website, is in [plan](plan.md). The research that came before Phase 0 is in [research](research.md).

## Working method

Each area of work went through the same five steps.

1. **Research.** Read upstream's code and documentation, established practice (for example Steam's and Xbox's storage screens for the library features, Cloudflare's limits for hosting), and checklists such as the Front-End Checklist and web.dev's PWA checklist. Findings and their sources are written down before any design ([research](research.md)).
2. **Audit.** Compare the project against that research and write numbered findings, each with file and line evidence and a priority.
3. **Decide.** Where more than one standard option exists, the choice and its reason go into a decision record before code changes ([decisions](decisions/README.md)).
4. **Fix.** Make the change, with a test where the finding can be tested.
5. **Prove.** Show the fix with a test that failed before and passes after, or a before-and-after measurement, and record it in the audit's follow-up table.

The first round, on 2026-12-19, ran one loop at a time: UI ([001](audits/001-ui.md), [002](audits/002-ui-delivery-check.md)), frontend ([003](audits/003-frontend.md)), backend ([004](audits/004-backend.md)) and security ([security 001](audits/security-001.md)). The second round, on 2026-12-20, audited the four-game site as a whole.

## The audit loop

Each audit follows the same shape.

- **Scope.** A list of files the audit covers, what earlier audits already closed, and done criteria for the fix.
- **Rule sets.** The checklists applied are named at the top: the public [antislop rule set](https://github.com/miqdadbadjuber/anti-slop) for UI, copy, accessibility and code comments; engineering rules from *Code Complete* for routine size and error handling; a five-part UI health score (accessibility, performance, theming, responsive layout, implementation).
- **Measure first.** Each audit starts with measurements: Lighthouse scores, bundle sizes, unit test runs, CI run times, contrast ratios computed by script, counts from searches. Two examples where measuring first changed the plan: the hidden tab using 73% CPU after an hour led to the pause design ([decision 08](decisions/08-pause-and-idle.md)), and a recorded JIT cache was timed and found to give no gain, so it was not shipped ([decision 16](decisions/16-no-jit-cache.md)).
- **Numbered findings.** Each finding has an id (F13, B10, P2), a priority, file and line evidence, why it matters, and a concrete fix. What could not be checked is stated, for example "not rendered" when no browser was available.
- **Decision.** "Recommended to fix" and "Recommended to skip" lists, each item with its reason.
- **Fixes in parallel.** In the second round, three fix branches ran at the same time, each owning a disjoint set of files: site pages (`fix/audit-pages`, [audit 005](audits/005-site-pages.md)), player and storage (`fix/audit-player`, [audit 006](audits/006-player.md)) and backend (`fix/audit-hosting`, [audit 007](audits/007-backend.md), [security 002](audits/security-002.md)), plus documentation ([audit 008](audits/008-docs.md)). A finding in another branch's files was handed over with its file and line, not edited, so no two branches changed the same file.
- **Proof.** Each follow-up table gives the commit and the proof: a unit test that failed before the fix, a browser test, a lint or `actionlint` run, or a check that a comment-only commit changes no code ([`tools/comments_only.py`](audits/tools/comments_only.py) strips comments from both versions of each changed file and compares the rest).
- **Follow-up.** Items that need a person or a setting (a manual macOS cursor check, a GitHub environment rule, a Sentry key setting) are listed as such, not marked done.

## Security method

Each security audit runs in two passes.

1. **Finder.** Map the attack surface, then hunt candidates across a coverage ledger of surfaces, trust boundaries and attack classes, so gaps in coverage are visible.
2. **Verifier.** A separate pass, run separately, without the finder's reasoning, re-reads every cited line, reproduces what can be run locally, and tries to disprove each candidate.

Each candidate ends as confirmed, needs validation or rejected; only confirmed ones carry a severity. In [security audit 001](audits/security-001.md) the verifier rejected 7 of 15 candidates and confirmed 8; each fix has its own proof. [Security audit 002](audits/security-002.md) confirmed 5 of 20 and rejected 11, with 4 left for validation.

## How AI was used

The code, the audits and this documentation were written by Claude Code, Anthropic's AI coding tool, in sessions directed and reviewed by the maintainer. The maintainer set the goals, chose between options where more than one standard approach existed, play-tested the live site, and approved merges to `main`, which deploys. Commits made this way carry a `Co-authored-by: Claude` trailer.

No AI claim was taken on trust. Each was checked in one of three ways:

- **Tests.** Unit tests and browser tests that start real games in Chrome (and, for pages, saves and the controller, in Chrome and Edge on Windows) run on every pull request and must pass before a deploy; counts are in [results](results.md).
- **Measurements.** Numbers in these documents come from a dated run with its conditions ([results](results.md)); estimates are not reported as results.
- **A separate review.** Security findings are verified by a separate pass that did not produce them, and tries to disprove them. Audit findings are written before any fix, and a fix counts as done only with its proof in the follow-up table.

## Tried and dropped

- **The default look.** The first build had no design direction and came out as a generic dark game-store look. [UI audit 001](audits/001-ui.md) caught it; a game-box shelf replaced it, and the Living room direction replaced that a day later ([decision 09](decisions/09-visual-direction.md)).
- **OpenArena.** The planned first game, chosen for its free licence. Wine loaded and the CPU was busy, but no window appeared in more than 2 minutes, so it was parked ([decision 17](decisions/17-catalogue.md)).
- **Age of Empires.** Tried for the larger catalogue; it failed with a DirectDraw error.
- **Need for Speed: Hot Pursuit 2.** Ran to its menus but never captured the mouse, so it was greyed out, then removed.
- **Eight simpler games.** Added on 2026-12-20 together with Caesar III to widen the library, then removed the same day because their low resolution and pixel art looked dated next to the 3D games. With Need for Speed, nine games were removed and four remain ([decision 17](decisions/17-catalogue.md)).
- **A recorded JIT cache.** Measured, no faster, 36 MB larger; not shipped ([decision 16](decisions/16-no-jit-cache.md)).
- **The "Click to play" overlay.** Removed after a bug with it was reproduced in Brave on macOS ([decision 21](decisions/21-no-click-to-play.md)).
- **A flaky browser test.** Deploy run 17 failed on a race in the saves browser test. The race was fixed in the test instead of retrying the run. A single CI retry was added later as a general guard ([audit 007](audits/007-backend.md), B18); Playwright reports a test that passes only on retry as flaky, so a retry does not hide one.
