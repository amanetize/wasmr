#!/usr/bin/env python3
"""Draw wasmr's PNG icons from the logo's shapes in web/public/logo.svg.

The logo is only axis-aligned rectangles, so it is drawn exactly at any size. The PNGs sit on
the site's dark background, so they read on light and dark browser themes alike.
Usage: python3 scripts/make-icons.py   (needs Pillow)
"""
import os, re
from PIL import Image, ImageDraw

root = os.path.join(os.path.dirname(__file__), "..")
svg = open(os.path.join(root, "web/public/logo.svg")).read()
W, H = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg).groups())
INK, GREEN, PLATE = (255, 255, 255), (160, 248, 57), (8, 9, 11)
layers = [(INK if "ink" in cls else GREEN, re.findall(r"M(\d+) (\d+)H(\d+)V(\d+)", d))
          for cls, d in re.findall(r'<path class="(\w+)" d="([^"]+)"', svg)]

def icon(size, pad, round_corners):
    big = size * 4  # draw large, then shrink, for smooth edges at small sizes
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    radius = big * 0.22 if round_corners else 0
    draw.rounded_rectangle([0, 0, big - 1, big - 1], radius=radius, fill=PLATE)
    scale = big * (1 - 2 * pad) / W
    x0, y0 = (big - W * scale) / 2, (big - H * scale) / 2
    for colour, rects in layers:
        for a, b, c, d in rects:
            draw.rectangle([x0 + int(a) * scale, y0 + int(b) * scale, x0 + int(c) * scale - 1, y0 + int(d) * scale - 1], fill=colour)
    return img.resize((size, size), Image.LANCZOS)

out = os.path.join(root, "web/public")
icon(32, 0.1, True).save(os.path.join(out, "favicon-32.png"), optimize=True)
icon(180, 0.16, False).convert("RGB").save(os.path.join(out, "apple-touch-icon.png"), optimize=True)
icon(192, 0.14, True).save(os.path.join(out, "icon-192.png"), optimize=True)
icon(512, 0.14, True).save(os.path.join(out, "icon-512.png"), optimize=True)
icon(512, 0.24, False).convert("RGB").save(os.path.join(out, "icon-maskable-512.png"), optimize=True)
print("icons written")
