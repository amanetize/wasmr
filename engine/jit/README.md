# Boxedwine engine (build)

These files are an unmodified WebAssembly build of [Boxedwine](https://github.com/danoon2/Boxedwine), licensed under the GNU General Public License v2 (see `LICENSE` here).

- Source: commit [`c2136e3a`](https://github.com/danoon2/Boxedwine/tree/c2136e3a) of danoon2/Boxedwine. `BUILD.txt` records the exact commit, the build variant and the Emscripten version. `SHA256SUMS` lists the files' checksums; every deploy checks them (`scripts/check-deploy.mjs`).
- To rebuild: check out that commit in `vendor/boxedwine`, run `make jit` in `project/emscripten` with Emscripten 5.0.7, then run `scripts/update-engine.sh`. Why the build is committed rather than rebuilt in CI: [decision 06](../../docs/decisions/06-committed-engine-build.md).

When the site is staged, `scripts/stage-site.sh` adds one script tag to the engine page: `guard.js` (in `web/public/engine/`) runs before the engine. It only allows the page to run inside wasmr's player, with the settings the player sends. The engine files themselves are not changed.
