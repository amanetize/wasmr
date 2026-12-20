#!/usr/bin/env bash
# Build wasmr's Oolite package from the official 32-bit Windows installer.
# Usage: scripts/repack-oolite.sh <installer.exe> <out.zip>
# Needs 7z (p7zip) and zip. The installer is checked against its pinned SHA-256 first. Files go
# into the zip in sorted order with fixed timestamps, so the same tools give the same zip.
set -euo pipefail
INSTALLER_SHA256=dd26fb6b0380c11977caa47dd76102a4690882b96e0df5dbb960f2ef1b42ff67  # Oolite-1.88_x86.exe
here="$(cd "$(dirname "$0")" && pwd)"
installer="$(cd "$(dirname "${1:?installer}")" && pwd)/$(basename "$1")"
out="$(cd "$(dirname "${2:?out.zip}")" && pwd)/$(basename "$2")"
echo "$INSTALLER_SHA256  $installer" | sha256sum -c -
work="$(mktemp -d)"
trap 'rm -r -- "$work"' EXIT
7z x -y -o"$work/extracted" "$installer" >/dev/null
mv "$work/extracted/oolite.app" "$work/game"
mkdir -p "$work/game/GNUstep/Defaults"
cp "$here/oolite/GNUstepDefaults" "$work/game/GNUstep/Defaults/.GNUstepDefaults"
cp "$here/oolite/LICENSE.TXT" "$here/oolite/GPL.TXT" "$here/oolite/README-wasmr.txt" "$work/game/"
cd "$work/game"
find . -exec touch -h -d 2017-10-01T00:00:00Z {} +
rm -f "$out"
find . -mindepth 1 | LC_ALL=C sort | zip -q -X -9 "$out" -@
sha256sum "$out"
stat -c '%s bytes' "$out"
