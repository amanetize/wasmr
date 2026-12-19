#!/usr/bin/env bash
# Assemble the deployable site in <out>: the built web app, the committed engine, and (with
# --link) the local game pieces. Only what the catalog uses is included.
#   /            library, game, storage, play pages (web/dist)
#   /engine/     Boxedwine (engine/jit)
#   /packages/   game and runtime pieces (scripts/package.mjs)
# Usage: scripts/stage-site.sh <out> [--link <packages dir>]
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:?usage: stage-site.sh <out> [--link <packages dir>]}"
(cd "$here/web" && npm run --silent build)
rm -rf "$out"
mkdir -p "$out/engine"
cp -R "$here/web/dist/." "$out/"
cp "$here"/engine/jit/boxedwine.{html,js,wasm,css} "$here"/engine/jit/boxedwine-shell.js "$here"/engine/jit/fsfs.js "$out/engine/"
if [ "${2:-}" = "--link" ]; then
  ln -s "$(cd "${3:?--link needs a folder}" && pwd)" "$out/packages"
fi
echo "Staged $out"
