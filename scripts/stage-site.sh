#!/usr/bin/env bash
# Assemble the deployable site in <out>: the built web app, the committed engine, and (with
# --link) the local game pieces. Only what the catalog uses is included.
#   /            site pages: library, game, Storage, About, play, 404, offline (web/dist)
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
cp "$here"/engine/jit/boxedwine.{js,wasm,css} "$here"/engine/jit/boxedwine-shell.js "$here"/engine/jit/fsfs.js "$out/engine/"
# The engine page gets two additions, served from web/dist, that run before any engine script:
# web/public/engine/guard.js checks the address, then gl-stream.js keeps streamed graphics
# data from stalling the browser.
node -e '
const fs = require("fs");
const html = fs.readFileSync(process.argv[1], "utf8");
const at = html.indexOf("<script");
const added = ["guard.js", "gl-stream.js"];
if (at < 0 || added.some((f) => !fs.existsSync(process.argv[3] + "/" + f))) { console.error("stage-site: cannot add " + added.join(" and ")); process.exit(1); }
fs.writeFileSync(process.argv[2], html.slice(0, at) + added.map((f) => "<script src=" + f + "></script>").join("") + html.slice(at));
' "$here/engine/jit/boxedwine.html" "$out/engine/boxedwine.html" "$out/engine"
# Boxedwine asks for an optional pre-built JIT cache: wasm-jit-modules.zip, or
# <app>-jit-modules.zip for games mounted with app=. Ship empty ones: the engine reads an
# empty zip as no cache, instead of getting a 404.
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
