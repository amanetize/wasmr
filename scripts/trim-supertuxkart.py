#!/usr/bin/env python3
"""Trim an extracted SuperTuxKart for Windows (32-bit) to a small browser demo.

Keeps one track (Around the Lighthouse) and four karts, drops translations, replays, challenges
and Grand Prix files, deletes textures used only by the removed tracks and karts, keeps the menu
and race music, and halves every image wider than 512 px. Adds the GPL text (COPYING) and a
README-wasmr.txt with the source links and the list of changes, from scripts/supertuxkart/.
Deterministic: same input, same files.

Usage: trim-supertuxkart.py <extracted installer dir> <output dir>
Called by scripts/repack-supertuxkart.sh. SuperTuxKart is GPL-3.0 (code) and CC-BY-SA / GPL /
public domain (art, see data/licenses.txt), so a trimmed copy may be redistributed.
"""
import glob, os, re, shutil, subprocess, sys
src, dst = sys.argv[1], sys.argv[2]
KEEP_TRACKS = {"lighthouse"}
KEEP_KARTS = {"tux", "suzanne", "wilber", "puffy"}
if os.path.exists(dst): shutil.rmtree(dst)
shutil.copytree(src, dst, ignore=shutil.ignore_patterns('$PLUGINSDIR', '*.pdb', '*.ico', 'mk-ca-bundle.pl'))
d = os.path.join(dst, "data")
def strings_of(path):
    try: b = open(path, 'rb').read()
    except Exception: return set()
    return set(m.decode('latin1').lower() for m in re.findall(rb'[A-Za-z0-9_\-\.]{3,}', b))
def gather(roots):
    s = set()
    for r in roots:
        for dp, _, fs in os.walk(r):
            for f in fs: s |= strings_of(os.path.join(dp, f))
    return s
removed_roots = [os.path.join(d, "tracks", n) for n in os.listdir(os.path.join(d, "tracks")) if n not in KEEP_TRACKS] + \
    [os.path.join(d, "karts", n) for n in os.listdir(os.path.join(d, "karts")) if n not in KEEP_KARTS]
removed_refs = gather(removed_roots)
for sub, keep in (("tracks", KEEP_TRACKS), ("karts", KEEP_KARTS)):
    for n in os.listdir(os.path.join(d, sub)):
        p = os.path.join(d, sub, n)
        if os.path.isdir(p) and n not in keep: shutil.rmtree(p)
shutil.rmtree(os.path.join(d, "po")); os.makedirs(os.path.join(d, "po"))
for f in os.listdir(os.path.join(d, "replay")): 
    p=os.path.join(d,"replay",f); (shutil.rmtree if os.path.isdir(p) else os.remove)(p)
base_roots = [os.path.join(d, x) for x in ("tracks", "karts", "models", "gui", "skins", "gfx", "shaders", "challenges", "grandprix")] + \
    [os.path.join(d, f) for f in os.listdir(d) if f.endswith('.xml')] + [os.path.join(dst, "supertuxkart.exe")]
refs = gather(base_roots)
# Library objects: keep the ones named in refs, then add their strings.
lib = os.path.join(d, "library")
for n in os.listdir(lib):
    if n.lower() not in refs and n.lower() in removed_refs: shutil.rmtree(os.path.join(lib, n))
refs |= gather([lib])
# Textures: keep files named in refs, with or without extension, and all XML.
tex = os.path.join(d, "textures")
kept = 0
for dp, _, fs in os.walk(tex):
    for f in fs:
        fl = f.lower(); stem = os.path.splitext(fl)[0]
        if fl.endswith('.xml') or fl in refs or stem in refs: kept += 1; continue
        trackish = fl.startswith(("hd_", "stk", "gfx_")) or "_nm." in fl or "normal" in fl
        if trackish or fl in removed_refs or stem in removed_refs: os.remove(os.path.join(dp, f)); continue
        kept += 1
mus = os.path.join(d, "music")
want = {"main_theme.music", "menutheme.ogg", "klabauter_dance.music", "klabauter_dance.ogg", "race_summary.music", "race_summary.ogg",
        "race_win_theme.music", "race_win_theme.ogg", "lose_theme.music", "lose_theme.ogg", "licenses.txt",
        "kart_grand_prix.music", "kart_grand_prix.ogg", "win_theme.music", "win_theme.ogg"}
for f in ("challenges", "grandprix"):
    for n in os.listdir(os.path.join(d, f)): os.remove(os.path.join(d, f, n))
for f in os.listdir(mus):
    if f not in want: os.remove(os.path.join(mus, f))
print("textures kept", kept)
# Halve every image wider than 512 px (less to download and less for the browser's GPU to sample).
for sub in ("textures", "tracks", "karts", "library"):
    for f in glob.glob(os.path.join(d, sub, "**", "*"), recursive=True):
        if not f.lower().endswith((".png", ".jpg", ".jpeg")): continue
        w = subprocess.run(["identify", "-format", "%w", f + "[0]"], capture_output=True, text=True).stdout.strip()
        if w.isdigit() and int(w) > 512:
            subprocess.run(["mogrify", "-strip", "-define", "png:exclude-chunks=date,time", "-resize", "50%", f], check=True)
# The licence text and the statement of changes travel with the copy.
for f in ("COPYING", "README-wasmr.txt"):
    shutil.copyfile(os.path.join(os.path.dirname(os.path.abspath(__file__)), "supertuxkart", f), os.path.join(dst, f))
