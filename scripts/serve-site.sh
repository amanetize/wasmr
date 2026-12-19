#!/usr/bin/env bash
# Build the site and serve it locally the way it will be hosted (same files, same headers).
# Splits packages first if needed (scripts/package.mjs keeps finished ones).
# Usage: scripts/serve-site.sh [port]
set -euo pipefail
port="${1:-8080}"
here="$(cd "$(dirname "$0")/.." && pwd)"
node "$here/scripts/package.mjs" --out "$here/runtime/packages" >/dev/null
"$here/scripts/stage-site.sh" "$here/runtime/site" --link "$here/runtime/packages" >/dev/null
node "$here/scripts/check-deploy.mjs" "$here/runtime/site"
exec node "$here/scripts/static-server.mjs" --root "$here/runtime/site" --port "$port"
