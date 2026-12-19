#!/usr/bin/env bash
# Serve an unmodified upstream Boxedwine browser build with upstream's own server.
# Usage: scripts/serve-upstream.sh [jit|multiThreadedJit|release|multiThreaded] [port]
# Stages runtime/serve/<mode>/ with symlinks to the build output, the Wine
# filesystem (as boxedwine.zip) and any reference app ZIPs, then serves it.
set -euo pipefail

mode="${1:-jit}"
port="${2:-8000}"
here="$(cd "$(dirname "$0")/.." && pwd)"
emdir="$here/vendor/boxedwine/project/emscripten"

case "$mode" in
  jit) build="Jit" ;;
  multiThreadedJit) build="MultiThreadedJit" ;;
  release) build="Release" ;;
  multiThreaded) build="MultiThreaded" ;;
  *) echo "unknown mode: $mode" >&2; exit 1 ;;
esac

src="$emdir/Build/$build"
[ -f "$src/boxedwine.wasm" ] || { echo "missing build: run 'make $mode' in $emdir" >&2; exit 1; }

fs="$here/runtime/filesystems/TinyCore15Wine11.0.zip"
[ -f "$fs" ] || { echo "missing Wine filesystem: $fs" >&2; exit 1; }

stage="$here/runtime/serve/$mode"
rm -rf "$stage"
mkdir -p "$stage"
for f in "$src"/*; do
  case "$(basename "$f")" in Users|.*) continue ;; esac
  ln -s "$f" "$stage/"
done
ln -s "$fs" "$stage/boxedwine.zip"
for z in "$here"/games/reference/*.zip "$here"/games/*/package/*.zip; do
  [ -e "$z" ] && ln -s "$z" "$stage/"
done

exec node "$emdir/server.mjs" --root "$stage" --port "$port"
