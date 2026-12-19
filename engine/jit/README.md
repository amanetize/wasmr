# Boxedwine engine (build)

These files are an unmodified WebAssembly build of [Boxedwine](https://github.com/danoon2/Boxedwine), licensed under the GNU General Public License v2 (see `LICENSE` here).

- Source: commit [`c2136e3a`](https://github.com/danoon2/Boxedwine/tree/c2136e3a) of danoon2/Boxedwine. `BUILD.txt` records the exact commit, the build variant and the Emscripten version.
- To rebuild: check out that commit in `vendor/boxedwine`, run `make jit` in `project/emscripten`, then run `scripts/update-engine.sh`.
