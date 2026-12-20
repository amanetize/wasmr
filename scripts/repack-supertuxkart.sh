#!/usr/bin/env bash
# Build wasmr's SuperTuxKart package from the official 32-bit Windows installer.
# Usage: scripts/repack-supertuxkart.sh <installer.exe> <out.zip>
# Needs 7z (p7zip), ImageMagick (identify, mogrify), python3 and zip.
# The installer is checked against its pinned SHA-256 first. Files go into the zip in sorted
# order with fixed timestamps, so the same tools give the same zip.
set -euo pipefail
INSTALLER_SHA256=9270bb5c5e8e798fdd436567ca3626f88949c54f20eacfd2dfde4daf81d9e899  # SuperTuxKart-1.5-installer-i686.exe
here="$(cd "$(dirname "$0")" && pwd)"
installer="$(cd "$(dirname "${1:?installer}")" && pwd)/$(basename "$1")"
out="$(cd "$(dirname "${2:?out.zip}")" && pwd)/$(basename "$2")"
echo "$INSTALLER_SHA256  $installer" | sha256sum -c -
work="$(mktemp -d)"
trap 'rm -r -- "$work"' EXIT
7z x -y -o"$work/extracted" "$installer" >/dev/null
python3 "$here/trim-supertuxkart.py" "$work/extracted" "$work/game"
cd "$work/game"
find . -exec touch -h -d 2025-10-20T00:00:00Z {} +
rm -f "$out"
find . -mindepth 1 | LC_ALL=C sort | zip -q -X -9 "$out" -@ # folders too: the game needs some empty ones
sha256sum "$out"
stat -c '%s bytes' "$out"
