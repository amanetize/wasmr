# Audit 008: documentation, licences and evidence

Date: 2026-12-20. Commit audited: `545a019` (main). Scope: every tracked Markdown and text file, the full git history (16 commits), commit messages, the four game profiles, the runtime manifest, the packaging scripts, the About page, the art in `web/art-src/`, and the public `game-files` release. Read-only: nothing in the repository was changed.

Method:
- Keyword scan of every tracked text file for assistant context files, references to off-repo discussion and personal details, followed by a full read of every `.md` file.
- History scan: every file ever added or deleted (`git log --diff-filter=AD --name-status`) and every commit message and trailer.
- Licence check: the hosted game packages were downloaded from the `game-files` release and their contents listed; licence files inside the SuperTuxKart package were read; upstream licence pages were consulted (sources at the end).
- Evidence check: every claim in README.md and the docs was matched to a dated measurement. Unit tests were run (`npx vitest run` on a copy of `web/`) and the browser tests were listed (`npx playwright test --list`).

Priority: HIGH = fix before the repository is shared; MEDIUM = fix in the docs rewrite; LOW = fix when convenient.

Counts: 35 findings. Hygiene H1 to H13 (5 HIGH, 7 MEDIUM, 1 LOW), licences L1 to L12 (3 HIGH, 4 MEDIUM, 5 LOW), proof R1 to R10 (2 HIGH, 5 MEDIUM, 3 LOW).

---

## 1. Repo hygiene

Rule: nothing pushed contains assistant context, instruction or prompt files, an assistant's stored notes, references to off-repo discussion, work-log notes or personal details.

History result: no assistant context, prompt, instruction, notes or log file was ever added in any of the 16 commits. The only problems are in the content of tracked documents and a few code comments. No history rewrite is needed for hygiene (see H13).

### H1. HIGH. Reference to an assistant's stored notes

- `BUILD-PLAN.md:202` said that where more than one standard approach exists, a person chooses, and pointed to an assistant's stored notes for the answers.
- Problem: the pointer leads to an assistant's notes store, which is not part of the project.
- Fix: delete the sentence. The rule it describes becomes part of `docs/how-it-was-built.md` ("where more than one standard option exists, the decision is recorded in `docs/decisions/`").

### H2. HIGH. DESIGN.md describes how it was written, not what it decides

- `DESIGN.md:3` credited the file's wording to an AI assistant formatting a person's answers.
- `DESIGN.md:9`, `:17`, `:21`, `:36` and `:47` attributed each design choice to a person instead of stating its reason.
- Fix: rewrite as `docs/design.md`: identity, theme, colour, type, imagery and dials, each with its one-line reason. Move "who chose what" out entirely; the choice and its reason go to `docs/decisions/`.

### H3. HIGH. Workflow note left in an audit

- `anti-slop/audit-004-backend-2026-12-19.md:64`: a heading marking three decisions as taken without discussion and still awaiting sign-off (CI downloads with no Git LFS, engine build committed, inline styles allowed).
- `anti-slop/audit-004-backend-2026-12-19.md:55`: a decisions heading attributed to a person.
- Problem: the heading is a note between collaborators, and it leaves three decisions looking unsettled.
- Fix: record the three as decisions with reasons (D6, D7, D17 in the docs plan below) and delete the heading.

### H4. HIGH. Questions sent outside the repository

- `records/research-library-features.md:45` and `anti-slop/audit-001-2026-12-19.md:40` said the open questions had been put to a person outside the repository, and did not record the answers.
- Fix: replace both with the outcome: "Decided in D11 to D13 (see `docs/decisions/`)."

### H5. HIGH. Assistant browser and an unnamed tester in test records

- `records/phase1.md:49`: a results heading that names an AI assistant's embedded browser (Chromium 156, ANGLE Metal on an Apple M4).
- `records/phase1.md:79`: a results heading that names the tester only by role.
- `records/phase1.md:88`: says the tester's browser, sound and MIPS were not reported and stay open for Phase 1.
- Fix: name the test setup neutrally: "Automated run in an embedded Chromium 156 (no service worker, no pointer lock)" and "Manual run, 2026-12-19". Replace line 88 with the open items as a checklist, or close them with results (see R6).

### H6. MEDIUM. Audit files speak the vocabulary of a coding-assistant rule pack

- Folder name `anti-slop/` and rule codes throughout (`R-37`, `R-23`, `R-40`, "Hard Gate", "Purpose-Gate").
- `anti-slop/audit-001-2026-12-19.md:3`: "Checked against antislop core and antislop-ui."
- `anti-slop/audit-002-2026-12-19.md:3`: "Mode: during (global preference)." This is a tool setting, not project information.
- `anti-slop/audit-001-2026-12-19.md:9`: "it fell back to the model's default 'dark gaming store' look". The fact is worth keeping (it shows a generated default being caught and replaced); the wording is not.
- Fix: move to `docs/audits/ui-001.md` and `ui-002-delivery-check.md`; replace rule codes with the plain criterion ("no design direction", "asset created without a source", "hero image loads late"); keep a one-line note that the checklist used is the public antislop rule set, with its link, if a source is wanted. Reword line 9 as "The first build had no design direction and came out as a generic dark game-store look ...".

### H7. MEDIUM. Choices attributed to a person

Each of these records a decision by pointing at a person instead of stating the decision and its reason:

| File | Lines |
| --- | --- |
| `BUILD-PLAN.md` | 21, 22, 190, 192, 195, 260, 277 |
| `records/library-features-v1.md` | 3 |
| `records/phase5-site-v1.md` | 31 |
| `records/security-audit-001.md` | 69 |
| `anti-slop/audit-001-2026-12-19.md` | 44, 48, 49, 67 |
| `anti-slop/audit-002-2026-12-19.md` | 20 |
| `anti-slop/audit-003-frontend-2026-12-19.md` | 3, 42 |

- Fix: replace each with the decision record ID, for example "Pause after 30 s hidden and 5 min idle; never unload (D10)". In decision records, write "Decision", "Reason", "Options considered"; no attribution line is needed for a one-maintainer project.

### H8. MEDIUM. Personal machine and home-folder details

- `BUILD-PLAN.md:14` "installed at `~/emsdk` (not Homebrew)", `:16` "on this Mac (arm64, 16 GB)", `:52` "About 46 GB is free now", `:272` "Disk space is tight at about 46 GB free".
- `browser-game-runtime-plan.md:16`, `:38` and `:102` name the author's own computer.
- `records/phase0.md:9` "macOS (Darwin 25.6.0), arm64, 16 GB RAM", `:10` free disk, `:18`, `:21`, `:36` `~/emsdk`.
- `records/phase1.md:11` `source ~/emsdk/emsdk_env.sh`.
- `records/security-audit-001.md:43` "a clean build of upstream c2136e3a on this Mac".
- Fix: keep one "Test machine" row in `docs/results.md` (chip, RAM, OS, browsers with versions), because measured numbers need it. Drop free disk space and "this Mac". Write paths as `$EMSDK/emsdk_env.sh`.

### H9. MEDIUM. Session-state notes and tool-specific browser names

- `BUILD-PLAN.md:286`: "Not yet verified: visual click-through and the antislop delivery gate, because the local server was stopped." A note about a work session, and stale.
- "in-app Chromium" / "built-in Chromium": `records/phase1.md:3`, `records/phase2-shortlist.md:3`, `records/phase5-site-v1.md:3`, `:32`, `:49`, `:52`, `records/library-features-v1.md:17`, `anti-slop/audit-002-2026-12-19.md:3`.
- Fix: delete line 286 (the redesign was verified later: `anti-slop/audit-002` is the delivery check). Replace "in-app Chromium" with "embedded Chromium test browser (no service worker, no pointer lock)", which is the part that matters for reading the results.

### H10. MEDIUM. Security audit method wording

- `records/security-audit-001.md:3`: "adapted from Cloudflare's security-audit skill." "Skill" names an assistant feature; the source is not linked.
- `records/security-audit-001.md:6`: "A separate verifier agent, which did not find them, re-reads every cited line and tries to disprove each one."
- `records/security-audit-001.md:10`: cites an article by title only.
- Fix: keep the method (the separate verifier is the strongest evidence in the repo, see the docs plan) but write it as method: "Two passes. A finder pass listed candidates against a coverage ledger. A verifier pass, run separately and without the finder's conclusions, re-read every cited line and tried to disprove each candidate." Link the method source and the article, or drop the title.

### H11. MEDIUM. Code comments with the same problem (owned by the code-comment audit)

Listed here so the code fixes do not miss them:
- `scripts/build-images.sh:2`, `web/src/images.ts:1`, `web/src/library.ts:30` and `web/src/styles.css:5` attribute a choice to a person.
- `web/src/play.ts:223` "the Mac cursor would show" (say "the system cursor").
- `web/src/device.ts:66` "Score 1.0 is calibrated to an Apple M4 Pro in Chrome (see records/)": no record describes the calibration (see R5).
- Code also links to records by path: `web/src/play.ts:224` (`records/phase1.md`), `web/e2e/security.spec.ts:52`, `.github/workflows/deploy.yml:11` and `:165`, `scripts/stage-site.sh:17` (`records/security-audit-001.md`), `scripts/stage-site.sh:27` (`records/jit-cache.md`). If records move to `docs/`, these paths must change in the same pull request.

### H12. MEDIUM. Visitor-facing templates and credits still describe the old catalogue

- `.github/ISSUE_TEMPLATE/game-problem.yml:9`: options are "Half-Life Uplink, Max Payne, Need for Speed Hot Pursuit 2". SuperTuxKart and Caesar III are missing and Need for Speed was removed, so a bug report for the first featured game cannot be filed.
- `DESIGN.md:17` "Max Payne red, NFS blue, Half-Life orange"; `DESIGN.md:47` "'Coming soon' games at the end".
- `README.md:89` names rights holders of removed games (Electronic Arts, Interplay, Microsoft, Maxis, Namco, SaadaSoft, Chris Pirih) and omits the SuperTuxKart team and Gathering of Developers (see L7).
- Fix: template options from the four profiles (plus "Other"); DESIGN and README updated in the rewrite.

### H13. LOW. History and commit messages: clean, no action

- No file named like an assistant context, notes, prompt, instruction or log file was ever added (all 16 commits checked).
- Author addresses are GitHub noreply addresses.
- Four commits carry `Co-authored-by: Claude` trailers (`08bb1d6`, `f29faf3`, `767a19e`, `545a019`; the squashed ones repeat them per original commit). These are honest attribution and support the "how it was built" story; keep them.
- Commit bodies describe code, not discussions. "seen in Brave on a Mac" (`f29faf3`) is a bug reproduction, which is fine.
- Conclusion: no `git filter-repo` is needed for hygiene. Fix the current files; the old wording stays in history, which is acceptable because none of it is personal or secret.

---

## 2. Licences and attribution

Current catalogue: SuperTuxKart, Max Payne, Half-Life: Uplink, Caesar III. Every hosted file is served twice: by Cloudflare Pages as 16 MiB pieces, and as a whole file from the public GitHub release `game-files`.

| Item | Hosted file | Where it comes from | Licence terms on record |
| --- | --- | --- | --- |
| SuperTuxKart 1.5 | `supertuxkart-1.5-wasmr1.zip`, 94,758,766 B | Built by `.github/workflows/game-packages.yml` from the official `SuperTuxKart-1.5-installer-i686.exe` (SHA-256 pinned in `scripts/repack-supertuxkart.sh:8`), trimmed by `scripts/trim-supertuxkart.py` | Code GPL-3.0-or-later, art mostly CC BY-SA 3.0/4.0 (upstream). Not recorded in the repo beyond a docstring (`trim-supertuxkart.py:9-10`) |
| Max Payne demo | `MaxPayneDemo.zip`, 136,027,034 B | boxedwine.org (`profiles/maxpayne.json` `package.source`), mirrored to the release | None |
| Half-Life: Uplink | `web-halflife-v56-r3.zip`, 51,827,571 B | boxedwine.org, mirrored | None |
| Caesar III demo | `c3.zip`, 18,243,448 B | boxedwine.org, mirrored | None |
| Windows runtime | `TinyCore15Wine11.0.zip`, 216,597,433 B | boxedwine.org filesystem 66 (`web/src/runtime.json`), mirrored | About page: "Tiny Core Linux 15 with Wine 11.0 (GNU LGPL v2.1)" |
| Boxedwine engine | `engine/jit/*` (committed) | Build of danoon2/Boxedwine `c2136e3a` | GPL-2.0, `engine/jit/LICENSE`, source commit in `engine/jit/README.md` |
| Font | Bricolage Grotesque (npm `@fontsource-variable/bricolage-grotesque`) | Bundled at build | SIL OFL 1.1, named on About and README |

### L1. HIGH. The public release still hosts the files of nine removed games

- The `game-files` release (public, linked from the deploy workflow) still holds: `web-nfshp2-v56-r3.zip` (377 MB, Need for Speed: Hot Pursuit 2 demo), `OP2Demo.zip` (Outpost 2), `mtm.zip` (Monster Truck Madness), `norse.zip`, `castl11a.zip`, `pb2.zip`, `pinball.zip`, `arcade.zip`, `ski32.zip`. About 431 MB in total, with download counts above zero.
- They serve no purpose after `545a019`, and each is a commercial title with no recorded redistribution terms. The release text also still calls itself a mirror of files "the Boxedwine project publishes", which is no longer true for SuperTuxKart.
- Fix: delete the nine assets from the release and update its description. Deleting release assets does not touch git history. **Needs the maintainer's decision.**

### L2. HIGH. No game's licence terms were recorded before the link went public

- `BUILD-PLAN.md:74` set the rule: "Before the link goes public (Phase 6): a public URL is redistribution even for a personal project. Record each chosen game's licence terms in `records/`. If a game's terms don't allow redistribution, keep the site private with Cloudflare Access." No such record exists in `records/`.
- What the hosted packages contain (inspected 2026-12-20):
  - Max Payne: `help/readme.htm` is an empty frameset; no EULA or distribution terms. The original installer, which held the demo licence, is not part of the package. The zip also contains macOS resource-fork files (`__MACOSX/`), so it is a hand-made repack, not the publisher's file. 3D Realms' 2002 announcement of demo v1.05 states no distribution terms.
  - Half-Life: Uplink: `readme.txt` ends "Copyright (1998 Sierra On-Line, Inc.)", with no distribution clause. The package is a Boxedwine repack of an installed Wine prefix (`home/username/.wine/drive_c/...`).
  - Caesar III: `readme.txt` is installation and ordering text ("TO ORDER: Please call Sierra On-line ..."), with no distribution clause.
- Many demo licences of the period allowed free distribution but not modification or repackaging; these three are repacks. The risk is low in practice (twenty-year-old demos, takedown line on README and About) but it is not documented.
- Fix: one of (a) find each demo's original licence text (from the original installer) and record it in `docs/credits-and-licences.md`; (b) state in that file that no terms could be found, that the files are hosted as published by Boxedwine, and that any rights holder can have them removed; (c) gate the site with Cloudflare Access as Phase 2 planned. **Needs the maintainer's decision.** Recommendation: (b) now, (a) when the original installers can be found.

### L3. HIGH. SuperTuxKart binaries ship without the GPL text or a source offer

- The package holds `supertuxkart.exe` and 22 DLLs at its root and no `COPYING` or GPL text (only the art `licenses.txt` files under `data/`). `trim-supertuxkart.py:17` drops the installer's `$PLUGINSDIR`.
- No page, profile or release note links the corresponding source.
- GPL-3.0 §4 and §6 require a copy of the licence with each copy, and the Corresponding Source either with it, through a written offer, or from an equivalent place (§6(d)). The DLLs carry their own terms: OpenAL Soft (`OpenAL32.dll`, LGPL-2.1, source required), Mbed TLS (Apache-2.0, notices), SDL2 (zlib), libcurl, FreeType, HarfBuzz, libvpx, libpng, SQLite, shaderc and others.
- Fix: build `supertuxkart-1.5-wasmr2.zip` with `COPYING` (GPL-3.0), `SOURCE.txt` (link to the upstream 1.5 source release and the `1.5` tag of stk-code and stk-assets, plus the wasmr commit of `repack-supertuxkart.sh` and `trim-supertuxkart.py`) and a third-party notices file. Attach the upstream 1.5 source archive to the `game-files` release so the source sits next to the binary. Add a source line to the About credits. New package means a new SHA-256 in `profiles/supertuxkart.json`.

### L4. MEDIUM. SuperTuxKart art credits are incomplete and the changes are not stated

- `profiles/supertuxkart.json` keyart credit: "Around the Lighthouse track screenshot, SuperTuxKart (CC BY-SA)". The track's own `data/tracks/lighthouse/licenses.txt` says CC BY-SA 4.0, by Jean-Manuel "samuncle" Clémençon (2012 to 2015) and Matthew Trescott (2017). Authors and version are missing.
- Box art credit: "made for wasmr from the game's own logo (rastapax, CC BY-SA 3.0) and track screenshot". The logo is CC BY-SA 3.0 or later, so the composite is a derivative that must itself be offered under CC BY-SA, and the credit should say so.
- The trimmed package removes tracks and karts and halves every texture wider than 512 px (`trim-supertuxkart.py:67-73`). CC BY-SA requires indicating changes.
- Proposed credits:
  - Key art: "Screenshot of the Around the Lighthouse track by Jean-Manuel Clémençon and Matthew Trescott, CC BY-SA 4.0."
  - Box art: "Made for wasmr from the SuperTuxKart logo by rastapax (CC BY-SA 3.0) and a screenshot of Around the Lighthouse. This image is CC BY-SA 4.0."
  - Package note (About and `SOURCE.txt`): "Trimmed by wasmr from the official 1.5 installer: one track and four karts kept, textures over 512 px halved. The game program is unchanged."

### L5. MEDIUM. Caesar III key art has no known author or licence

- `profiles/caesar3.json` keyart credit: "Background: background art, filed there as fan art (via LaunchBox Games Database)". No author, no licence. The image is 1600 x 740, a common storefront banner size, so it may be publisher store art mislabelled as fan art, or a fan's work used without permission. Either way the source is unrecorded.
- The same problem was noted for the removed Need for Speed key art (`anti-slop/audit-002-2026-12-19.md:20`).
- Fix: replace it with a screenshot of the hosted Caesar III demo (lowest risk) or with official press art whose source URL is recorded.

### L6. LOW. Commercial box and key art is used without a licence

- Max Payne and Half-Life key art: "Steam library art"; box art for Max Payne, Half-Life and Caesar III: scans via MobyGames and LaunchBox. These are copyrighted promotional images, used to identify the games. Common practice, credited, with a takedown line.
- Half-Life: Uplink shows the full Half-Life box, which the credit states honestly ("Uplink shipped as a free demo with no box of its own").
- Fix: say in `docs/credits-and-licences.md` that the images identify the games, belong to their publishers, and are removed on request. No change to the images.

### L7. MEDIUM. README, About page and release text make statements that are no longer true

- `README.md:89` and the About page "Games and art" section: "The game files are freely distributed demos, trials, shareware and freeware, as published by the Boxedwine project." SuperTuxKart is open-source software built by wasmr from the official installer.
- About: "The games, their names, and their box and key art belong to their rights holders, and are not covered by wasmr's licence." SuperTuxKart's code and art are free licences, and its box art is a wasmr derivative under CC BY-SA.
- `README.md:89` rights-holder list names publishers of removed games and leaves out the SuperTuxKart team and Gathering of Developers.
- Fix: split the credits into "Open-source game" (SuperTuxKart, its licences and source) and "Freely distributed demos" (the other three, as published by Boxedwine). Regenerate the rights-holder list from the profiles.

### L8. MEDIUM. Windows runtime licence line is incomplete

- The runtime archive (216.6 MB) is redistributed by wasmr from two places. About says "Tiny Core Linux 15 with Wine 11.0 (GNU LGPL v2.1)". Wine is LGPL-2.1; Tiny Core also contains GPL-2.0 components such as BusyBox. The "Sources" links point to project home pages, not to the sources for filesystem revision 66.
- Fix: list the main components with their licences, link the Wine 11.0 source release and the Tiny Core 15 source repository, and link Boxedwine's notes on how filesystem 66 is built. Optionally attach those source archives to a `sources` release.

### L9. LOW. Boxedwine source is linked, not offered from the same place

- `engine/jit/LICENSE` (GPL-2.0) and `engine/jit/README.md` link commit `c2136e3a` on GitHub. GPL-2.0 §3 counts source as distributed when it is offered "from the same place" as the binary; the binary is served from wasmr.pages.dev and the source only from the upstream repository.
- Fix: attach a `git archive` of `c2136e3a` to a release in this repository and link it from About and `engine/jit/README.md`. Cheap, and removes the question.

### L10. LOW. Font licence text is not shipped with the font

- The site self-hosts Bricolage Grotesque. OFL 1.1 asks that the copyright notice and licence accompany redistributed copies; the About page links the project but no licence file is served.
- Fix: serve `licenses/OFL-bricolage-grotesque.txt` (copy the upstream `OFL.txt` with its copyright line) and link it from About.

### L11. LOW. wasmr's own licence version is ambiguous

- `README.md:87` and About say "GNU GPL v2" without "only" or "or later"; `LICENSE` is the plain GPL-2.0 text. CONTRIBUTING says contributions are "GNU GPL v2".
- Fix: state `GPL-2.0-only` or `GPL-2.0-or-later` in README, About and CONTRIBUTING. SuperTuxKart (GPL-3.0) runs as a separate program, so its licence does not constrain wasmr's.

### L12. LOW. Third-party runtime DLLs inside the Max Payne package

- `MaxPayneDemo.zip` includes `MFC42.DLL`, `MSVCRT.DLL`, `MSVCP60.DLL`, `MSVCIRT.DLL` (Microsoft Visual C++ 6 runtime), shipped as part of the demo.
- No action beyond noting them in `docs/credits-and-licences.md` under the demo's entry.

---

## 3. Proof and results

### R1. HIGH. The four shipped games have no dated test record

- All four profiles say `"status": "tested"`, but `records/` has no entry for SuperTuxKart at all, and none for the current launch settings of Max Payne (`-nodialog`, registry setup to 1024x768) or Half-Life (`-vid_mode 2 +map hldemo1`), both introduced in `545a019`.
- The only per-game timings are from the old setup in an embedded test browser (`records/phase2-shortlist.md`, `records/phase5-site-v1.md`).
- Fix: `docs/results.md` with one row per game and browser: cold start (Play to first frame, live site, empty cache), warm start, frame rate in play, CPU and RAM, sound, mouse capture, controller, and whether a full level or race was completed. Date, commit, machine and browser version on every row.

### R2. HIGH. Test counts disagree with each other and with the code

| Source | Unit tests | Browser tests |
| --- | --- | --- |
| `BUILD-PLAN.md:259` | 17 | 8 |
| `anti-slop/audit-003-frontend-2026-12-19.md:53` | 17 | 8 |
| `anti-slop/audit-004-backend-2026-12-19.md:81-82` | 17 | 11 |
| Measured 2026-12-20 at `545a019` | **31 passed** (7 files, `vitest run`, 0.5 s) | **25 listed** in 5 files (`playwright test --list`; not run here). One skips when no game is "coming soon" (`web/e2e/smoke.spec.ts:121`) |

- Fix: one number, with date and commit, in `docs/results.md`, taken from the CI run that deployed. Remove counts from the other docs.

### R3. MEDIUM. Lighthouse and bundle numbers predate most of the site

- Lighthouse library 100, game 98, Storage 98 (`BUILD-PLAN.md:195`, `anti-slop/audit-003:58-64`), "Lighthouse accessibility 100 on all pages" (`BUILD-PLAN.md:227`) and "JS about 18 KB gzip" (`BUILD-PLAN.md:238`) were measured 2026-12-19, before the About page, saves, controller support, the error-report loader and the four-game showcase. The About page was never measured.
- Fix: re-run Lighthouse (mobile and desktop) on the live site for library, game, Storage and About; record commit and date. Re-measure bundle size from the build output.

### R4. MEDIUM. README claims with no number or with weaker evidence than stated

- `README.md:3` "Nothing to download or set up": the first SuperTuxKart play downloads 311 MB (217 MB runtime plus 95 MB game). Say "nothing to install".
- `README.md:26` "the next visit starts at once": no warm-start time is recorded. Give the measured warm start.
- `README.md:15-17` "Controller: Yes": controller support was tested only with a simulated pad (`BUILD-PLAN.md:232`, `:275`). Say "Yes (tested with a simulated controller)" until a real one is tested.
- `README.md:27` pause after 30 s and 5 min: backed by code and by the 2026-12-19 measurement (105% CPU running, 4.7% paused, Max Payne). Link it.

### R5. MEDIUM. Test machine is described three different ways, and the speed score has no record

- "Apple M4" (`records/phase1.md:49`, `records/jit-cache.md:9`), "Apple M4 Pro" (`records/phase2-shortlist.md:3`, `web/src/device.ts:58`, `:66`), "arm64, 16 GB" (`records/phase0.md:9`, `BUILD-PLAN.md:16`).
- `web/src/device.ts:66` says the score is calibrated to an M4 Pro "(see records/)"; no record explains the calibration or the per-game `cpuScore` thresholds (0.4 to 0.6).
- Fix: one test-machine table; a short `docs/results.md` section on how the speed score was calibrated and how each game's threshold was chosen.

### R6. MEDIUM. Open checks in records were never closed

- `records/phase1.md:64-77` manual checklist (sound, MIPS, which browser) "still open".
- `records/phase5-site-v1.md:56` "Manual run in Chrome and Brave: sound, mouse capture, fullscreen, pause and resume, idle stop".
- `records/library-features-v1.md:26-28` and `anti-slop/audit-002-2026-12-19.md:36-38` "Not verified here".
- `BUILD-PLAN.md:280` "deploy.yml (not yet run on GitHub)": it has since run (deploys succeed).
- Fix: close each with a dated result or mark it superseded, in the new results and audit docs.

### R7. MEDIUM. The engine guard changed after the only security audit

- `records/security-audit-001.md` (2026-12-19, "Searched all 6 commits", C15) is the only independent review. Since then `545a019` made the guard accept `&` and quotes in launch arguments for `launch.setup` commands, which widens what the guard lets through to the engine page.
- Fix (backend fix): run the verifier pass again on the guard change and record it as security audit 002. This audit only flags the missing evidence.

### R8. LOW. Plan statements contradicted later without a recorded decision

- "ship complete games rather than trimmed ones" (`BUILD-PLAN.md:19`, `:89`), but SuperTuxKart is trimmed to one track.
- Chunks of 25 MiB (`BUILD-PLAN.md:25`, `:90`), but pieces are 16 MiB.
- "Click to play" after boot (`BUILD-PLAN.md:22`, `:111`), removed in `f29faf3`.
- "After 15 minutes: stop the emulator" (`BUILD-PLAN.md:152`) against "never unload automatically" (`:21`).
- "First game ... OpenArena" (`browser-game-runtime-plan.md:81`), parked in Phase 2.
- Fix: each becomes a decision record with "Supersedes" (see the decisions list).

### R9. LOW. Package sizes are well backed

- Every size in `README.md:13-18` matches the pinned `bytes` in the profiles to the rounding shown, and every file has a pinned SHA-256 checked before use. Keep this as the model for other claims.

### R10. LOW. The split between Boxedwine and wasmr is only in a planning document

- The clearest statement of what upstream provides and what this project builds is the "Ownership" table in `browser-game-runtime-plan.md:158-168`, written before any code. README gives one bullet (`README.md:24`).
- Fix: move an updated version into README and `docs/architecture.md` (proposed text in the docs plan).

---

## Draft Results table

Every number below exists in the repository today, except the two marked "this audit". Numbers measured before the four-game showcase (`545a019`) are marked "pre-showcase" and need re-measuring.

| Area | Metric | Value | Date | Conditions | Source |
| --- | --- | --- | --- | --- | --- |
| Tests | Unit tests | 31 passed, 7 files, 0.5 s | 2026-12-20 | `vitest run`, commit `545a019`, Node 22 | this audit |
| Tests | Browser tests | 25 in 5 files (1 conditional skip) | 2026-12-20 | `playwright test --list` | this audit |
| Packages | Windows runtime | 216,597,433 B (217 MB), shared | pinned | SHA-256 in `web/src/runtime.json` | runtime.json |
| Packages | SuperTuxKart | 94,758,766 B (95 MB); first play 311 MB with runtime | pinned | trimmed from the 1.5 installer (690 MB of game data per `767a19e`) | profile, commit |
| Packages | Max Payne / Half-Life / Caesar III | 136.0 / 51.8 / 18.2 MB | pinned | SHA-256 per profile | profiles |
| Delivery | Piece size, parallelism, retries | 16 MiB, 3 at a time, up to 3 retries | 2026-12-19 | `src/packages.ts` | audit-004 B1 |
| Engine | Clean build time | 61 s | 2026-12-19 | `make -j8 jit`, Emscripten 5.0.7 | phase1 |
| Engine | Compressed size | 4.46 MB to 1.16 MB (Brotli, live) | 2026-12-19 | wasmr.pages.dev | BUILD-PLAN:239 |
| Engine | Emulated speed | Notepad idle ~212 MIPS; System Shock 2 600 to 950; Max Payne ~1,300; NFS menu ~1,430; Half-Life ~1,650 | 2026-12-19 | embedded Chromium, Apple M4 / M4 Pro | phase1, phase2-shortlist |
| Start | Half-Life, Start Windows to ready | 16.6 to 19.5 s (3 runs), packages installed | 2026-12-19 | local server, Apple M4, Chrome | jit-cache |
| Start | Max Payne start to menu | ~45 s (old launcher path, pre-showcase) | 2026-12-19 | local files | phase5-site-v1 |
| Start | Half-Life start to menu | ~30 s (pre-showcase) | 2026-12-19 | local files | phase5-site-v1 |
| Start | JIT cache experiment | no gain (mean 19.2 s with the cache, 18.3 s without); cache would add 36 MB; not shipped | 2026-12-19 | Half-Life, 3 runs each | jit-cache |
| Resources | Max Payne running / paused | 105% CPU, 1.68 GB / 4.7% CPU | 2026-12-19 | tab hidden pause | phase5-site-v1 |
| Resources | Baseline problem | 73% CPU, 2.7 GB after ~1 h in a hidden pane | 2026-12-19 | System Shock 2 demo, upstream page | BUILD-PLAN:139 |
| Web | Lighthouse mobile performance | library 52 to 100, game 38 to 98, Storage 74 to 98 (pre-showcase) | 2026-12-19 | Lighthouse 12, slow 4G, 4x CPU | audit-003 |
| Web | LCP / TBT / CLS (after) | 1.7 to 1.8 s / 0 ms / 0.039 to 0.096 (pre-showcase) | 2026-12-19 | same | audit-003 |
| Web | Page weight (after) | library 211 KB, game 122 KB, Storage 92 KB (pre-showcase) | 2026-12-19 | same | audit-003 |
| Web | JS / CSS / font | ~18 KB gzip / 4.7 KB gzip / 132 to 44 KB (pre-showcase) | 2026-12-19 | build output | audit-003 |
| Security | Audit 001 | 8 confirmed (1 medium, 4 low, 3 info), 7 rejected, 3 notes; all fixed | 2026-12-19 | finder pass plus separate verifier pass | security-audit-001 |
| Security | CSP violations before policy | 3,918 Wasm compiles, 11 inline styles, 11 inline handlers, 1 data: image | 2026-12-19 | report-only policy, Half-Life start | audit-004 |
| Deploy | Staged site | 123 files, 754 MiB (old 12-game catalogue) | 2026-12-19 | `check-deploy.mjs` | audit-004 |

### Missing measurements

For each of the four games, in Chrome and Brave on the live site, with machine, browser version, date and commit:
- Cold start: Play pressed to first game frame, empty cache, with download time separated from boot time.
- Warm start: same, with the game already installed.
- Frame rate in play (SuperTuxKart race, Max Payne first level, Half-Life first map, Caesar III city view), and emulated MIPS.
- CPU and RAM while playing and while paused.
- Play-through: one complete race or level, with sound, mouse capture and save checked.
- Controller with a real pad (at least one game).
- A second, slower machine, so the speed score thresholds have two data points.
- Lighthouse on all four pages after the showcase, and the current bundle size.
- Staged deploy size and file count for the four-game catalogue.

---

## Docs plan

### New documentation set

| File | Contents |
| --- | --- |
| `README.md` (rewrite) | What wasmr is in two sentences; live link; screenshot; the four games table (sizes from profiles); "What Boxedwine does, what wasmr builds" (below); develop, test, deploy; link list to `docs/`; licences summary pointing to `docs/credits-and-licences.md` |
| `docs/results.md` | The Results table above, re-measured; test machine table; how the speed score is calibrated; per-game matrix (R1); test counts from CI (R2) |
| `docs/how-it-was-built.md` | Phases 0 to 7 in a paragraph each; the working loop (research, audit, decide, fix, verify, one loop each for UI, frontend, backend, security); measure first (the 73% CPU hidden-tab finding drove the pause design; the JIT cache was measured and rejected); finder pass plus separate verifier pass with proof per fix (security audit 001: 15 candidates, 7 rejected by the verifier); what was rejected or overruled (generated dark game-store look replaced; game-box shelf replaced by Living room; OpenArena never drew a frame; Age of Empires failed with a DirectDraw error; Need for Speed never captured the mouse and was dropped; nine simpler games added on 2026-12-20, then removed the same day in favour of four good-looking ones; JIT cache rejected; Click to play overlay removed after a Brave bug); a short, honest note on which parts were written with an AI coding assistant and how its work was checked (separate verifier, tests, measured numbers, commit trailers) |
| `docs/architecture.md` | Request path from a link to a running game; pieces and manifest; service worker and caches (`wasmr-games`, `wasmr-engine-<hash>`); the engine guard; profiles; CI and deploy jobs; the upstream/own split |
| `docs/decisions/` | One file per decision: context, decision, options, consequences, supersedes (list below) |
| `docs/credits-and-licences.md` | Per game: source URL, SHA-256, licence terms or "none found", changes made, art credits with licences; runtime components; engine and source location; font; wasmr's own licence; takedown process |
| `docs/audits/` | `ui-001.md`, `ui-002-delivery-check.md`, `frontend-003.md`, `backend-004.md`, `security-001.md`, and the 2026-12-20 audits; reworded per H3 to H10; each ends with a "Follow-up" table of fix and proof |
| `docs/design.md` | From `DESIGN.md` (H2), current catalogue colours, dials with reasons; mockups referenced from `docs/design/mockups/` |
| `docs/plan.md` | From `BUILD-PLAN.md`: goal, phases with "done" status and links to results; "Later, not in scope"; open risks still open. Checklist section kept, ticks dated |
| `docs/research.md` | From `browser-game-runtime-plan.md` (findings and evidence table, ownership table as first written) and `records/research-library-features.md` (platform comparison) |

Proposed README lines on the split:

> Boxedwine provides the engine: an x86 emulator compiled to WebAssembly with a JIT, a Linux and Wine userland that runs Windows programs, and the browser bridges for graphics, sound, input and file storage. wasmr uses it unchanged and builds everything around it: game packages split into checked pieces, the player that downloads, installs and starts a game, a guard that only lets the engine page run inside that player, saves export and import, controller mapping, the library and storage pages, browser tests, and the CI that verifies, scans and deploys every file.

### Decision records found (for `docs/decisions/`)

| ID | Decision | Source |
| --- | --- | --- |
| D1 | Upstream Boxedwine `c2136e3a`, unmodified; 26R1 as fallback | BUILD-PLAN:13; records/phase0.md:29 |
| D2 | Emscripten 5.0.7, matching upstream CI | BUILD-PLAN:14; phase0:37 |
| D3 | Cloudflare Pages free plan, `wasmr.pages.dev`; R2 only if needed | BUILD-PLAN:24, :26; audit-004:62 |
| D4 | 16 MiB pieces, 3 parallel, joined through the service worker, engine unchanged (supersedes 25 MiB chunks) | audit-004:59-60; BUILD-PLAN:25 |
| D5 | GitHub Actions plus Wrangler; secret-free build job, separate deploy job | audit-004:61; security-audit-001 C8 |
| D6 | Game files not in git; fetched by CI, SHA-256 pinned, no Git LFS; `game-files` release as first source | audit-004:66; deploy.yml:68-70; commit 32e69d8 |
| D7 | Engine build committed with `SHA256SUMS`, not rebuilt in CI | audit-004:67; security-audit-001 C5 |
| D8 | Guard script added at staging instead of patching the engine | security-audit-001:69-71 |
| D9 | Keep the last 3 deployments | security-audit-001 C4 |
| D10 | Pause 30 s after hidden, 5 min idle pause, never unload (supersedes the 15-minute stop) | BUILD-PLAN:21, :152; phase5-site-v1:31 |
| D11 | Living room visual direction, replacing the generated default and the game-box shelf | anti-slop/audit-001:9, :44; DESIGN.md:8 |
| D12 | Bricolage Grotesque, self-hosted | DESIGN.md:21; audit-003 F5 |
| D13 | Accent colour per game, white text at 4.5:1 | DESIGN.md:17 |
| D14 | Dark theme, fixed (key art is the light source) | DESIGN.md:13 |
| D15 | AVIF with WebP fallback at responsive widths | audit-003:42 |
| D16 | "New version, Reload" prompt; never interrupt a running game | audit-003:42 |
| D17 | Two enforced CSPs, `wasm-unsafe-eval`, hashed engine handlers, inline styles allowed | audit-004 B2, B9 |
| D18 | Playwright plus Vitest, Biome | audit-003:42 |
| D19 | Ship empty JIT cache files; no recorded cache | records/jit-cache.md |
| D20 | OpenArena parked (no frame drawn) | phase2-shortlist:14, :46 |
| D21 | Catalogue: Max Payne first (Phase 2), then 12 games, then four showcase games best first (supersedes "ship complete games") | phase2-shortlist:43; BUILD-PLAN:277; commits 7714f6c, 767a19e, 545a019 |
| D22 | SuperTuxKart trimmed to one track and four karts (95 MB instead of 690 MB) | commit 767a19e; trim-supertuxkart.py |
| D23 | Only legally hostable games: open source, official demos, freeware | CONTRIBUTING:6; idea.yml:16 |
| D24 | Error reports opt-in (Sentry, off without a DSN, IP storage off, errors only) | README:65-73; BUILD-PLAN:260 |
| D25 | No Click to play overlay; capture on pointerdown (supersedes BUILD-PLAN:22) | commit f29faf3 |
| D26 | Desktop Chromium browsers first; Firefox, Safari and phones out of scope | BUILD-PLAN:27, :265 |
| D27 | Controller through the Gamepad API mapped to keys, per-game layout in profiles | BUILD-PLAN:113, :232 |
| D28 | Fixed processor score in CI so shared runners don't fail the speed check | commit c644d8c |

### Disposition of existing files

| File | Action | Reason |
| --- | --- | --- |
| `README.md` | Rewrite | Stale credits (L7), weak claims (R4), needs the upstream/own split (R10) and links to `docs/` |
| `CONTRIBUTING.md` | Keep, small edit | Fine; add licence version (L11) |
| `SECURITY.md` | Keep | Clean and accurate |
| `DESIGN.md` | Move to `docs/design.md` and rewrite | H2, H12 |
| `BUILD-PLAN.md` | Fold into `docs/plan.md` and `docs/decisions/` | H1, H7, H8, H9; stale counts and claims (R2, R3, R8) |
| `browser-game-runtime-plan.md` | Fold into `docs/research.md`, marked "as written 2026-12-18" | Historical research with useful evidence; status line is stale; H8 |
| `records/phase0.md` | Fold into `docs/results.md` (toolchain table) | Pins and checksums are useful; personal paths go (H8) |
| `records/phase1.md` | Move to `docs/audits/` or `docs/results.md` as "Phase 1: reproduce upstream", reworded | H5; open checks (R6) |
| `records/phase2-shortlist.md` | Fold into `docs/results.md` and D20, D21 | Real measurements; recommendation superseded |
| `records/phase5-site-v1.md` | Fold into `docs/how-it-was-built.md` and results | Mostly superseded design; measurements worth keeping |
| `records/library-features-v1.md` | Fold into `docs/how-it-was-built.md` | Feature list now in the code; click-through stale |
| `records/research-library-features.md` | Fold into `docs/research.md` | H4 |
| `records/jit-cache.md` | Move to `docs/results.md` or keep as `docs/experiments/jit-cache.md` | Clean, a good "measure first" example; update `scripts/stage-site.sh:27` link |
| `records/security-audit-001.md` | Move to `docs/audits/security-001.md` | Best evidence in the repo; H7, H8, H10; update four code links (H11) |
| `records/theme-mockups/*.jpg` | Move to `docs/design/mockups/` (keep the four direction mockups and the final type sample) or remove | Evidence of the direction choice; the twelve images show removed games' art |
| `anti-slop/audit-001..004` | Move to `docs/audits/` and reword | H3, H4, H6, H7 |
| `docs/*.jpg` | Keep | Current screenshots (show SuperTuxKart) |
| `engine/jit/README.md`, `BUILD.txt` | Keep; add source archive link | L9 |
| `.github/ISSUE_TEMPLATE/game-problem.yml` | Fix options | H12 |
| `.github/ISSUE_TEMPLATE/idea.yml`, `config.yml`, `pull_request_template.md` | Keep | Clean |
| `records/` folder | Remove once folded | Replaced by `docs/` |

---

## Recommended to fix

In this order, each as its own pull request where noted:

1. **Licence decisions first** (maintainer): delete the nine removed games' files from the `game-files` release (L1); choose how the three commercial demos are documented or gated (L2).
2. **SuperTuxKart compliance** (one pull request): `wasmr2` package with GPL text, source pointer and third-party notices; source archive on the release; corrected art credits and change notice; profile SHA-256 updated (L3, L4).
3. **Replace the Caesar III key art** with a screenshot of the demo (L5).
4. **Docs rewrite** (one pull request): new `docs/` tree and README per the plan; all hygiene fixes H1 to H10 and H12; credits page (L6, L7, L8, L10, L11); update the code links to moved records (H11 paths) in the same pull request so nothing points at a missing file.
5. **Measure and publish results**: run the per-game matrix in Chrome and Brave on the live site, re-run Lighthouse, take test counts from CI, and fill `docs/results.md` (R1 to R6).
6. **Security re-check** of the guard change (R7), recorded as security audit 002.
7. **Small items**: Boxedwine source archive on a release (L9), comment wording (H11, code-comment audit).

No git history rewrite is needed for hygiene (H13). If one is still wanted for other reasons, rewriting only the moved document paths keeps the commit timeline readable.

---

## Sources consulted

- SuperTuxKart licensing policy: https://supertuxkart.net/Licensing
- Debian copyright file for SuperTuxKart 1.5 (code GPL-3+, data licences): https://tracker.debian.org/media/packages/s/supertuxkart/copyright-1.5-1
- 3D Realms, Max Payne demo v1.05 announcement (no distribution terms stated): https://legacy.3drealms.com/news/2002/01/max_payne_demo_1.html
- Valve Developer Community, Half-Life: Uplink: https://developer.valvesoftware.com/wiki/Half-Life:_Uplink
- Licence files inside `supertuxkart-1.5-wasmr1.zip` (`data/licenses.txt`, `data/tracks/lighthouse/licenses.txt`, `data/gui/icons/licenses.txt`), and the readme files inside `MaxPayneDemo.zip`, `web-halflife-v56-r3.zip` and `c3.zip`, as downloaded from the `game-files` release on 2026-12-20.

---

## Follow-up (2026-12-20)

Branch `fix/audit-docs` (from `545a019`). Documentation only; code that links to moved documents is listed for the code branches.

| # | Status | What changed |
| --- | --- | --- |
| H1, H2, H4, H5, H7, H8, H9 | Fixed | `BUILD-PLAN.md`, `DESIGN.md` and `browser-game-runtime-plan.md` rewritten as `docs/plan.md`, `docs/design.md` and `docs/research.md`; the phase records folded into `docs/results.md`; attributions replaced by decision records; personal machine details reduced to one test-machine table |
| H3 | Fixed | The three decisions in audit 004 are now a table with reasons, linked to decisions 05, 06 and 14 |
| H6 | Fixed in part | Audits moved to `docs/audits/` and reworded; the rule codes stay, with a link to the public rule set in each audit and in `docs/audits/README.md` |
| H10 | Fixed | Security audit 001 describes the two passes as method; the article reference is reworded as tool choice |
| H11 | Handoff | Code comments and paths belong to the code branches (audits 005 to 007, K items); paths to moved documents are listed for them |
| H12 | Fixed | Game problem template lists the four games and "Other"; design and README describe the current shelf; a Removal request template added |
| H13 | No action | As recommended |
| R1 | Fixed in part | `docs/results.md` has the per-game table: warm start, frame rate and emulated speed were measured on the live site on 2026-12-20 (`a2b4f94`); cold start and a full play-through are still to be measured |
| R2 | Fixed | One place for test counts, with date and commit; other documents no longer repeat them |
| R3 | Open | Lighthouse numbers marked as measured before `545a019`; re-run listed in `docs/plan.md` |
| R4 | Fixed | README says "nothing to install", drops "starts at once", and marks controller support as tested with a simulated controller |
| R5 | Fixed in part | One test-machine table; the M4 and M4 Pro naming conflict is stated, not resolved; the speed score method is described, and how each threshold was picked is recorded as not known |
| R6 | Fixed | Open checks closed as superseded by the per-game table, or listed as still to measure |
| R7 | Fixed elsewhere | Security audit 002 re-checked the guard change (C22 rejected, C29 fixed) |
| R8 | Fixed | Each changed plan item has a decision record that says what it superseded |
| R9 | No action | As recommended |
| R10 | Fixed | README and `docs/architecture.md` state what Boxedwine provides and what this repository builds |
| L2, L6, L7, L11, L12 | Documented | `docs/credits-and-licences.md` records that no redistribution terms were found for the three demos, the art's status, the split between the open-source game and the demos, the Visual C++ runtime DLLs in the Max Payne demo; L11 closed on 2026-12-20: GPL v2 only, matching the package files |
| L4 | Documented | Credits page carries the track authors, licence versions and the change notice; the profile credits and the About page licence list now match it |
| L1 | Decided | The removed games' files stay in the release by the maintainer's choice (2026-12-20); no page links to them |
| L5 | Fixed | Caesar III key art replaced on 2026-12-20 with the demo's own title screen (Impressions Games and Sierra Studios) |
| L3 | Fixed in part | `supertuxkart-1.5-wasmr2.zip` (2026-12-20) carries the GPL text, source links, the bundled libraries and the list of changes; the upstream source archive is not yet attached in the release |
| L8, L9, L10 | Open | Runtime and engine sources, font licence file: listed under "Open items" in `docs/credits-and-licences.md` |
