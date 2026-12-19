// Cache Storage names, shared by the app and (at build time) the service worker.
// Game files keep stable names: each file's version is tracked on its own (wasmr.installed),
// so an engine update never forces players to download their games again.
export const GAMES_CACHE = "wasmr-games";
/** Pieces of a download that hasn't been joined yet (an interrupted download resumes from them). */
export const PIECES_CACHE = "wasmr-games-pieces";
/** Engine files live in "wasmr-engine-<hash of their content>" (vite.config.ts), so a new engine replaces the old one. */
export const ENGINE_CACHE_PREFIX = "wasmr-engine-";
