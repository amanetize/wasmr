# Credits and licences

What wasmr hosts, where each file comes from, and the terms it is hosted under. Every hosted game file is pinned by size and SHA-256 in its profile (`profiles/*.json`) and is served twice: by Cloudflare Pages as 16 MiB pieces, and as a whole file from this repository's public `game-files` release.

If you hold rights to anything listed here and want it removed, open a "Removal request" issue on this repository and it will be taken down.

## wasmr itself

The code in this repository is licensed under the GNU General Public License version 2 (`LICENSE`). Whether that is "version 2 only" or "version 2 or later" is not yet stated in the repository (open item below).

## Engine and runtime

| Component | What is hosted | Licence | Source |
| --- | --- | --- | --- |
| Boxedwine | `engine/jit/*`, an unmodified build of commit `c2136e3a` | GPL-2.0 (`engine/jit/LICENSE`) | https://github.com/danoon2/Boxedwine/tree/c2136e3a; build details in `engine/jit/BUILD.txt` |
| Wine 11.0 | inside the Windows runtime, `TinyCore15Wine11.0.zip` (216,597,433 B), filesystem revision 66 as published by boxedwine.org | LGPL-2.1 | https://www.winehq.org/ |
| Tiny Core Linux 15 | the rest of the Windows runtime | mixed; includes GPL-2.0 parts such as BusyBox | http://tinycorelinux.net/ |
| Bricolage Grotesque | the site's typeface, self-hosted from `@fontsource-variable/bricolage-grotesque` | SIL Open Font License 1.1 | https://github.com/ateliertriay/bricolage |

## Games

### SuperTuxKart 1.5 (open source)

- Hosted file: `supertuxkart-1.5-wasmr1.zip`, 94,758,766 B.
- Where it comes from: built by `.github/workflows/game-packages.yml` from the official `SuperTuxKart-1.5-installer-i686.exe`, whose SHA-256 is pinned in `scripts/repack-supertuxkart.sh`.
- Changes: trimmed by wasmr with `scripts/trim-supertuxkart.py`. One track (Around the Lighthouse) and four karts (Tux, Suzanne, Wilber, Puffy) are kept with the files they reference, and every texture wider than 512 px is halved. The game program is unchanged.
- Code licence: GNU GPL version 3 or later. Source: https://github.com/supertuxkart/stk-code/tree/1.5. Game data: the `1.5` tag of the stk-assets repository.
- Art licences: the Around the Lighthouse track is CC BY-SA 4.0, by Jean-Manuel "samuncle" Clémençon (2012 to 2015) and Matthew Trescott (2017). The karts and the logo are mostly CC BY-SA 3.0, with some GPL parts; each asset's `licenses.txt` inside the package lists its authors.
- Site art: the key art is a screenshot of Around the Lighthouse (CC BY-SA 4.0, authors above). The box art was made for wasmr from the SuperTuxKart logo by rastapax (CC BY-SA 3.0) and a screenshot of the same track, and is offered under CC BY-SA 3.0.

### Max Payne, Half-Life: Uplink, Caesar III (freely distributed demos)

These three are commercial games' freely distributed demos, hosted as the Boxedwine project repackaged them for its own browser examples. No redistribution terms were found inside the packages (inspected 2026-12-20, [audit 008](audits/008-docs.md), L2): the original installers, which held the demo licences, are not part of the repacks. They are hosted on the understanding that the demos were made for free distribution, and any rights holder can have them removed as described at the top of this page.

| Game | Hosted file | Source | Rights holder | Inside the package |
| --- | --- | --- | --- | --- |
| Max Payne demo (2001) | `MaxPayneDemo.zip`, 136,027,034 B | https://boxedwine.org/builds/demos/apps/MaxPayneDemo.zip | Remedy Entertainment, Rockstar Games; published by Gathering of Developers | `help/readme.htm` is an empty frameset; Microsoft Visual C++ 6 runtime DLLs ship with the demo |
| Half-Life: Uplink (1999) | `web-halflife-v56-r3.zip`, 51,827,571 B | https://boxedwine.org/builds/demos/apps/web-halflife-v56-r3.zip | Valve; published by Sierra | `readme.txt` ends with a 1998 Sierra On-Line copyright line, no distribution clause |
| Caesar III demo (1998) | `c3.zip`, 18,243,448 B | https://boxedwine.org/boxedwine/apps/c3.zip | Impressions Games; published by Sierra | `readme.txt` holds installation and ordering text, no distribution clause |

## Box art and key art

The images identify the games. They belong to their publishers, are credited on each game page, and are removed on request.

| Game | Box art | Key art |
| --- | --- | --- |
| SuperTuxKart | made for wasmr, CC BY-SA 3.0 (see above) | track screenshot, CC BY-SA 4.0 (see above) |
| Max Payne | Gathering of Developers, 2001, scan via MobyGames | Remedy Entertainment / Rockstar Games, Steam library art |
| Half-Life: Uplink | Sierra Studios, 1998, scan via MobyGames; Uplink shipped as a free demo with no box of its own, so this is the Half-Life box | Valve, Steam library art |
| Caesar III | Sierra Studios, 1998, scan via LaunchBox Games Database | filed on LaunchBox Games Database as fan art; author and licence unknown |

## Open items

- SuperTuxKart package: the GPL text, a source pointer and third-party notices for the bundled DLLs (OpenAL Soft, Mbed TLS, SDL2, libcurl and others) are not yet inside the zip; the upstream 1.5 source archive is not yet attached next to the binary. Fix: a `wasmr2` package and a new SHA-256 in the profile ([audit 008](audits/008-docs.md), L3).
- SuperTuxKart credits in the profile and on the About page: authors, licence versions and the change notice above still need to match ([audit 008](audits/008-docs.md), L4; [audit 005](audits/005-site-pages.md), W1).
- Caesar III key art: source unclear; replace it with a screenshot of the hosted demo or official art with a recorded source ([audit 008](audits/008-docs.md), L5).
- The three demos: find each demo's original licence text from its original installer and record it here ([audit 008](audits/008-docs.md), L2).
- `game-files` release: still holds the files of nine removed games (about 431 MB). They should be deleted ([audit 008](audits/008-docs.md), L1).
- Windows runtime: list its main components with their licences and link the Wine 11.0 and Tiny Core 15 sources ([audit 008](audits/008-docs.md), L8).
- Boxedwine source: offer an archive of `c2136e3a` from this repository's releases, next to the binary ([audit 008](audits/008-docs.md), L9).
- Font: serve the OFL licence text with the font ([audit 008](audits/008-docs.md), L10).
- wasmr licence: state `GPL-2.0-only` or `GPL-2.0-or-later` in README, About and CONTRIBUTING ([audit 008](audits/008-docs.md), L11).
