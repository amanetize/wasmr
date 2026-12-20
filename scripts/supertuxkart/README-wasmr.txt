SuperTuxKart 1.5, trimmed for wasmr
====================================

This is a modified copy of SuperTuxKart 1.5 for Windows (32-bit), made to run as a small demo
in the browser at https://wasmr.pages.dev.

Licences
- Code: GNU General Public License version 3 or later. The full text is in COPYING, next to
  this file.
- Game data: several licences, mostly Creative Commons BY-SA. Each folder's licenses.txt
  names the authors and the licence of every file (see data/licenses.txt).

Source
- Game code: https://github.com/supertuxkart/stk-code/tree/1.5
- Game data: the 1.5 tag of https://github.com/supertuxkart/stk-assets
- The official installer this copy was made from:
  https://github.com/supertuxkart/stk-code/releases/download/1.5/SuperTuxKart-1.5-installer-i686.exe
- The scripts that made this copy: https://github.com/amanetize/wasmr
  (scripts/repack-supertuxkart.sh and scripts/trim-supertuxkart.py)

Changes made by wasmr (2026)
- Kept one track (Around the Lighthouse) and four karts (Tux, Suzanne, Wilber, Puffy), with
  the files they use. Removed the other tracks and karts.
- Removed translations, replays, challenges and Grand Prix files, and most music.
- Halved the size of every image wider than 512 pixels.
- Added this file and COPYING.
- The game program (supertuxkart.exe) and its libraries are unchanged.
