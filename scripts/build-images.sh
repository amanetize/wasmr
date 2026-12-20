#!/usr/bin/env bash
# Generate responsive AVIF + WebP images from the originals in web/art-src/ (the owner's choice:
# AVIF with WebP fallback). Output: web/public/img/<kind>/<name>-<width>.{avif,webp}
# Needs macOS sips (AVIF) and cwebp (brew install webp). Re-run after changing an original.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
src="$here/web/art-src"
out="$here/web/public/img"

encode() { # kind name width source
  local kind=$1 name=$2 w=$3 f=$4
  local dst="$out/$kind/$name-$w"
  sips --resampleWidth "$w" -s format avif -s formatOptions 55 "$f" --out "$dst.avif" >/dev/null
  cwebp -quiet -q 76 -resize "$w" 0 "$f" -o "$dst.webp"
}

# Widths no wider than the original (always the smallest), so nothing is upscaled.
# Matches widthsFor() in web/src/images.ts.
widths() { # source width...
  local src_w=$1 w first=1; shift
  for w in "$@"; do
    if [ "$w" -le "$src_w" ] || [ "$first" = 1 ]; then echo "$w"; fi
    first=0
  done
}

rm -rf "$out"
mkdir -p "$out/keyart" "$out/boxart"
# Key art fills the screen: phone, laptop, large desktop.
for f in "$src"/keyart/*.jpg; do
  n=$(basename "$f" .jpg)
  sw=$(sips -g pixelWidth "$f" | awk '/pixelWidth/ {print $2}')
  for w in $(widths "$sw" 960 1600 2560); do encode keyart "$n" "$w" "$f"; done
done
# Box art: shelf tiles (about 150-184 px wide at 1x and 2x) and the loader (up to about 350 px).
for f in "$src"/boxart/*.jpg; do
  n=$(basename "$f" .jpg)
  sw=$(sips -g pixelWidth "$f" | awk '/pixelWidth/ {print $2}')
  for w in $(widths "$sw" 240 480 720); do encode boxart "$n" "$w" "$f"; done
done
du -sh "$out"/* && find "$out" -type f | wc -l
