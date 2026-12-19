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
# Boxedwine asks for an optional pre-built JIT cache: wasm-jit-modules.zip, or
# <app>-jit-modules.zip for games mounted with app=. A recorded cache made start-up no
# faster and added 36 MB (records/jit-cache.md), so ship empty ones: an empty zip
# means "no cache" to the engine, instead of a 404.
node -e '
const fs = require("fs"), path = require("path");
const empty = Buffer.concat([Buffer.from("PK\x05\x06"), Buffer.alloc(18)]);
const names = new Set(["wasm-jit-modules.zip"]);
for (const f of fs.readdirSync(process.argv[1])) {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.argv[1], f))).package;
  if (pkg.mount === "app") names.add(pkg.file.replace(/\.zip$/i, "") + "-jit-modules.zip");
}
for (const n of names) fs.writeFileSync(path.join(process.argv[2], n), empty);
' "$here/profiles" "$out/engine"
if [ "${2:-}" = "--link" ]; then
  ln -s "$(cd "${3:?--link needs a folder}" && pwd)" "$out/packages"
fi
echo "Staged $out"
