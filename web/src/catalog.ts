// Game catalogue, read from the profiles in /profiles at build time.

export interface GameProfile {
  id: string;
  title: string;
  edition: string;
  year: number;
  genre: string;
  developer: string;
  tagline: string;
  description: string;
  boxart: { src: string; width: number; height: number; credit: string };
  /** Wide official key art shown behind the selected game. `position` is a CSS object-position. */
  keyart: { src: string; width: number; height: number; position: string; credit: string };
  accent: string;
  /** `source` is where scripts/package.mjs fetches the original file before splitting it. */
  package: { file: string; mount: "app" | "overlay"; bytes: number; sha256: string; source: string; version: string };
  launch: {
    program: string;
    args?: string;
    resolution: string;
    bpp: number;
    registry?: string;
    /**
     * Windows commands run before the program, in order (for example `reg add ...` to choose the
     * game's own resolution, so it starts sharp and skips its settings dialog). Profile data only.
     */
    setup?: string[];
    /** How the picture is stretched to the player's size: "smooth" (default) blends pixels, "crisp" keeps hard edges. */
    scaling?: "smooth" | "crisp";
  };
  /** When to lift the loader: after the engine log matches `after` this many times, plus a delay. */
  ready: { after: string; occurrences?: number; delayMs?: number };
  /** Keys pressed for the player during startup, e.g. a launcher dialog's default button. */
  autoKeys?: { after: string; occurrences?: number; delayMs?: number; key: string; code: string; keyCode: number }[];
  controls: [string, string][];
  notes: string;
  requirements: { cpuScore: number; memoryGB: number };
  status: string;
  /** Controller support level shown to players. */
  controller: "none" | "partial" | "full";
  /** Library position: games are listed from the richest (1) to the simplest. */
  order: number;
  /** Shown first in the library, in its own "Featured" group. */
  featured?: boolean;
  /** Shown in the library, greyed out, but can't be played yet. */
  comingSoon?: boolean;
  /** "free": never capture the mouse (keyboard-driven games whose cursor hides in play). Default: follow the game. */
  mouse?: "auto" | "free";
  /** Default controller mapping (src/gamepad.ts). */
  gamepad?: import("./gamepad").ProfileGamepad;
}

import runtime from "./runtime.json";

/** Runtime shared by every game: the Wine filesystem the engine boots from. */
export const RUNTIME = runtime;

const modules = import.meta.glob<GameProfile>("../../profiles/*.json", {
  eager: true,
  import: "default",
});

export const GAMES: GameProfile[] = Object.values(modules).sort((a, b) => a.title.localeCompare(b.title));

export function findGame(id: string | null): GameProfile | undefined {
  return GAMES.find((g) => g.id === id);
}

export function engineUrl(game: GameProfile): string {
  const q = new URLSearchParams();
  q.set(game.package.mount, game.package.file);
  const { program, args, setup } = game.launch;
  if (setup?.length) {
    // One command line: cmd runs the setup commands, then the game.
    q.set("p", "cmd");
    q.set("args", ["/c", [...setup, args ? `${program} ${args}` : program].join(" & ")].join(" "));
  } else {
    q.set("p", program);
    if (args) q.set("args", args);
  }
  q.set("resolution", game.launch.resolution);
  q.set("bpp", String(game.launch.bpp));
  if (game.launch.registry) q.set("registry", game.launch.registry);
  if (game.launch.scaling) q.set("scale", game.launch.scaling);
  q.set("auto", "false");
  q.set("wine-override", "nomono");
  return `/engine/boxedwine?${q.toString()}`;
}

export interface PackageFile {
  /** Where the engine reads the joined file (served from Cache Storage by the service worker). */
  url: string;
  bytes: number;
  label: string;
  sha256: string;
  version: string;
}

export const RUNTIME_FILE: PackageFile = {
  url: `/engine/${RUNTIME.file}`,
  bytes: RUNTIME.bytes,
  label: RUNTIME.label,
  sha256: RUNTIME.sha256,
  version: RUNTIME.version,
};

export function gameFile(game: GameProfile): PackageFile {
  return {
    url: `/engine/${game.package.file}`,
    bytes: game.package.bytes,
    label: game.title,
    sha256: game.package.sha256,
    version: game.package.version,
  };
}

/** The runtime first, then the game: the order they download in. */
export function packageUrls(game: GameProfile): PackageFile[] {
  return [RUNTIME_FILE, gameFile(game)];
}

/** The engine's own databases for this game's writable files (saves, settings, Windows registry). */
export function saveDatabases(game: GameProfile): string[] {
  const key = `${game.package.mount}/${encodeURIComponent(game.package.file)}`;
  return [`/root/${key}`, `/d_drive/${key}`];
}

/** Folder holding a file's pieces and manifest; named by content, so it never changes meaning. */
export function piecesUrl(f: { sha256: string }): string {
  return `/packages/${f.sha256.slice(0, 16)}/`;
}
