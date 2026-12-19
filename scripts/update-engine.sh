#!/usr/bin/env bash
# Copy a Boxedwine Emscripten build into engine/<mode>/, the copy that is committed and
# deployed (CI does not rebuild the engine). Run after rebuilding in vendor/boxedwine.
# Usage: scripts/update-engine.sh [jit|multiThreadedJit]
set -euo pipefail
mode="${1:-jit}"
here="$(cd "$(dirname "$0")/.." && pwd)"
case "$mode" in
  jit) build="Jit" ;;
  multiThreadedJit) build="MultiThreadedJit" ;;
  *) echo "unknown mode: $mode" >&2; exit 1 ;;
esac
src="$here/vendor/boxedwine/project/emscripten/Build/$build"
[ -f "$src/boxedwine.wasm" ] || { echo "missing build: run 'make $mode' in vendor/boxedwine/project/emscripten" >&2; exit 1; }
dest="$here/engine/$mode"
rm -rf "$dest" && mkdir -p "$dest"
cp "$src"/boxedwine.html "$src"/boxedwine.js "$src"/boxedwine.wasm "$src"/boxedwine-shell.js "$src"/boxedwine.css "$src"/fsfs.js "$dest/"
commit="$(git -C "$here/vendor/boxedwine" rev-parse --short=8 HEAD 2>/dev/null || echo unknown)"
emcc="$(source "$HOME/emsdk/emsdk_env.sh" >/dev/null 2>&1; emcc --version 2>/dev/null | head -1 || echo unknown)"
printf 'Boxedwine %s, build %s\n%s\n' "$commit" "$build" "$emcc" > "$dest/BUILD.txt"
(cd "$dest" && shasum -a 256 boxedwine.html boxedwine.js boxedwine.wasm boxedwine-shell.js boxedwine.css fsfs.js > SHA256SUMS)
echo "Engine copied to $dest (checksums in SHA256SUMS)"
python3 "$here/scripts/engine-csp-hashes.py" "$dest/boxedwine.html" | sed 's/^/Inline handler hashes (must match web\/public\/_headers): /'
