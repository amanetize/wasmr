# Phase 2 record: game shortlist comparison

Date: 2026-12-19. Engine: `jit` build at `c2136e3a`, Wine 11 filesystem revision 66 (complete). Browser: the in-app Chromium (ANGLE Metal, Apple M4 Pro). Launched through `scripts/serve-upstream.sh jit 8000`.

These were automated smoke runs. Keyboard taps were sent by automation, and mouse capture and sound were not checked by hand.

## Results

| Game | Year / API | Package | Time to menu | Reached gameplay | Emulator speed in play | Graphics | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Max Payne Demo** | 2001, D3D8 | 136 MB | ~25 s to launcher, ~10 s to menu | Yes: alley level, player runs on W | ~1,300 MIPS | Best of the set: dynamic lighting, snow particles, detailed character | The launcher dialog idles at ~25 MIPS (the engine sleeps properly). The menu ignores clicks without mouse capture, but the keyboard works. |
| **NFS: Hot Pursuit 2** | 2002, D3D through the OpenGL renderer | 377 MB | ~100 s to the title screen | Not reached: automated input does not register in its menus | ~1,430 MIPS in the menu | Rich 3D menu backgrounds | 60 s at 0 MIPS while the page reads the 377 MB package, with no progress shown. Needs a manual run to judge racing. |
| **Half-Life: Uplink** | 1999, software renderer (`registry=gdi`) | 52 MB | ~40 s | Yes: first corridor, walking and crowbar work | ~1,650 MIPS | Good for its age; software rendering, so no GPU effects | The most responsive of the set. Upstream runs it on GDI rather than OpenGL. |
| **OpenArena 0.8.8** | 2008 (ioq3), OpenGL | 420 MB (repacked, stored) | Never: black screen for more than 2 min | No | ~720 MIPS busy, nothing drawn | n/a | Wine loads and the CPU is busy, but no window appears. Not yet diagnosed. |
| System Shock 2 demo (Phase 1 reference) | 1999, D3D6 | 73 MB | ~40 s | Yes | 600–950 MIPS | Dated | Reference only. |

## Checksums

| File | Size | SHA-256 |
| --- | --- | --- |
| `games/reference/MaxPayneDemo.zip` (boxedwine.org/builds/demos/apps) | 136,027,034 | `1b5ac32661c3c061a93ce34874bf54569ac35e6056e9406d9ed891374d4f7461` |
| `games/reference/web-nfshp2-v56-r3.zip` | 377,095,959 | `43cf41d4a7e064350212d260d79402b5d282531c916b096a718044c77f038662` |
| `games/reference/web-halflife-v56-r3.zip` | 51,827,571 | `0c01f41af9dc72ac4026488465a0d736882922de08eb96efe3c54ec87b28e784` |
| `games/openarena/original/openarena-0.8.8.zip` (SourceForge oarena) | 425,189,255 | `5a8faf7f5b51f351b0a1618c06b6b98a5f1a6758f1d39818de2c87df2a0bac4a` |

`openarena.exe` is PE32 for i386 (32-bit). It ships SDL 1.2, libogg, libvorbis and the `baseoa` and `missionpack` data. Our repack is `games/openarena/package/openarena.zip` (stored, uncompressed).

## Launch URLs (local)

- Max Payne: `boxedwine.html?app=MaxPayneDemo.zip&p=MaxPayneDemo.exe&resolution=1024x768&bpp=32&auto=true&wine-override=nomono`
- NFS HP2: `boxedwine.html?overlay=web-nfshp2-v56-r3.zip&p=c%3A%2Fweb-nfshp2.bat&registry=gl&resolution=800x600&bpp=32&auto=true&wine-override=nomono`
- Half-Life: Uplink: `boxedwine.html?overlay=web-halflife-v56-r3.zip&p=c%3A%2Fweb-halflife.bat&registry=gdi&resolution=800x600&bpp=32&auto=true&wine-override=nomono`
- OpenArena: `boxedwine.html?app=openarena.zip&p=openarena.exe&args=%2Bset%20r_fullscreen%200%20%2Bset%20r_mode%204%20%2Bset%20com_maxfps%2060&resolution=800x600&bpp=32&auto=true&wine-override=nomono`

## Observations for later phases

- **Loader (Phase 3/5):** large packages are read in the browser before the engine starts, with no progress. NFS sat at 0 MIPS for about 60 s. The stage loader must cover this.
- **Input (Phase 5):** DirectInput games (Max Payne, NFS) need mouse capture for menu clicks. Very short synthetic key taps can be missed. The controller mapping must hold each key down for at least one game frame.
- **Resources:** emulator speed rises to 1,300–1,650 MIPS in modern-ish 3D, which is about one full host core. Waiting dialogs drop to about 25 MIPS. This supports the pause and frame-cap plan.

## Recommendation

1. **Max Payne Demo** as the first game: the best graphics, real gameplay reached, and a moderate size.
2. **NFS: Hot Pursuit 2** as the second game, pending a manual race test. It is the most controller-friendly genre.
3. Half-Life: Uplink as a light, fast fallback.
4. OpenArena: park it. Diagnose only if we later need a free-licence title.
