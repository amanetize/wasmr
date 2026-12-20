Oolite 1.88 for wasmr
=====================

This is a copy of Oolite 1.88 for Windows (32-bit), repackaged to run in the browser at
https://wasmr.pages.dev.

Licences
- Code: GNU General Public License version 2 or later. LICENSE.TXT and GPL.TXT, next to this
  file, hold the notice and the full text.
- Artwork, models, sounds and configuration files: licensed under the GPL as above and also
  under Creative Commons Attribution-NonCommercial-ShareAlike 3.0, at the distributor's choice
  (see LICENSE.TXT). wasmr is free and non-commercial.
- Third-party libraries next to oolite.exe (SDL, OpenAL Soft, GNUstep Base, SpiderMonkey,
  libpng, libogg, libvorbis, eSpeak, PortAudio, libxml2, libiconv, zlib, pthreads-win32) come
  unchanged from the official installer, under their own licences.

Credits
Oolite was created by Giles C Williams and is developed by the Oolite community
(https://github.com/OoliteProject/oolite, contributors listed in Doc/contributors.txt there).

Source
- Game code and data: https://github.com/OoliteProject/oolite/tree/1.88
- The official installer this copy was made from:
  https://github.com/OoliteProject/oolite/releases/download/1.88/Oolite-1.88_x86.exe
- The script that made this copy: https://github.com/amanetize/wasmr
  (scripts/repack-oolite.sh)

Changes made by wasmr (2026)
- Took the program folder (oolite.app) out of the installer and placed it at the top level.
  Left out the installer's own files, the uninstaller and the PDF guides.
- Added GNUstep/Defaults/.GNUstepDefaults, which starts the game in a 1024x768 window with
  reduced detail and without shader effects. The settings can be changed in the game.
- Added this file, LICENSE.TXT and GPL.TXT.
- The game program, its data and its libraries are unchanged.
