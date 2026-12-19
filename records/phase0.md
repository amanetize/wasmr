# Phase 0 record: setup

Date: 2026-12-19. Status: complete.

## Host

| Item | Value |
| --- | --- |
| Machine | macOS (Darwin 25.6.0), arm64, 16 GB RAM |
| Free disk | 45 GB before setup; emsdk uses 1.8 GB and the Boxedwine clone 407 MB |
| Browsers | Google Chrome, Brave Browser Nightly |
| Other tools | git 2.54.0, cmake 4.4.5, GNU Make 3.81, node v24.10.0, npm 11.6.0, python 3.14.6 |

## Toolchain

| Item | Value |
| --- | --- |
| emsdk location | `~/emsdk` |
| emsdk commit | `7f4280111b8477703938110161e480c85229f710` |
| Emscripten | 5.0.7 (`263db4cffa6f9fc2ec514a70abac81362ea41849`) |
| Activate | `source ~/emsdk/emsdk_env.sh` (not added to the shell profile) |

## Upstream

| Item | Value |
| --- | --- |
| Repository | https://github.com/danoon2/Boxedwine |
| Path | `vendor/boxedwine` (git-ignored, unmodified) |
| Pinned commit | `c2136e3aa99d24b936f889d1afaa554b1453f2c5` (2026-12-17, "Merge pull request #190 from danoon2/fix/clean-up") |
| Describe | `26R1.0-1095-gc2136e3a`, which is 1095 commits after the 26R1.0 tag |

To restore: `git -C vendor/boxedwine checkout c2136e3aa99d24b936f889d1afaa554b1453f2c5`

## Confirmed from the pinned commit's docs

- Browser build: `source ~/emsdk/emsdk_env.sh && cd project/emscripten && make jit`.
- Jenkins browser tests pin Emscripten 5.0.7, which matches our install.
- Wine filesystem, revision 66:
  - Complete: https://boxedwine.org/v2/66/TinyCore15Wine11.0.zip
  - Compact web build: https://boxedwine.org/v2/66/TinyCore15Wine11.0-web.zip
- The filesystem goes into the build output directory as `boxedwine.zip`, served by `project/emscripten/server.mjs` (Node).
