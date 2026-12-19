// One source for the storage version, shared by the app and (at build time) the service worker.
// Bump it when the engine build or the Wine filesystem changes, so stale caches are dropped.
export const CACHE_VERSION = "wasmr-v1-c2136e3a-fs66";
