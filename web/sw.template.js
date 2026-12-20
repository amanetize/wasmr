// wasmr service worker: serves engine files and installed games from Cache Storage.
// The page downloads games with progress and stores them (src/packages.ts); this worker
// reads them back for the engine, and keeps the engine's own files for repeat visits.
// ENGINE_CACHE is filled in at build time from a hash of the engine files (vite.config.ts).
const ENGINE_CACHE = "__ENGINE_CACHE__";
const GAMES_CACHE = "__GAMES_CACHE__";
const PIECES_CACHE = "__PIECES_CACHE__";
const KEEP = new Set([ENGINE_CACHE, GAMES_CACHE, PIECES_CACHE]);
// Extensionless, like every page URL: Cloudflare Pages redirects "/x.html" to "/x", and a
// redirected response cannot be used to answer a navigation.
const OFFLINE_PAGE = "/offline";

// A new version waits until the page asks it to take over (the owner's choice: prompt to reload,
// never swap code under a running game). The very first install has nothing to replace and activates at once.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(ENGINE_CACHE).then((cache) => cache.add(OFFLINE_PAGE)));
});

// Earlier versions kept games in "wasmr-v1-…" caches: move their game files and pieces over.
async function adopt(key) {
  const old = await caches.open(key);
  const games = await caches.open(GAMES_CACHE);
  const pieces = await caches.open(PIECES_CACHE);
  for (const req of await old.keys()) {
    const path = new URL(req.url).pathname;
    const target = path.endsWith(".zip") ? games : path.startsWith("/packages/") ? pieces : null;
    if (!target || (await target.match(path))) continue;
    const res = await old.match(req);
    if (res) await target.put(path, res);
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (!key.startsWith("wasmr-") || KEEP.has(key)) continue;
        if (key.startsWith("wasmr-v1-")) await adopt(key);
        await caches.delete(key); // older engines and the legacy caches
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // Pages: always from the network; the offline page only when the network fails.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(async () => (await caches.match(OFFLINE_PAGE)) ?? Response.error()));
    return;
  }
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith("/engine/")) return;

  event.respondWith(
    (async () => {
      // Game files are stored by the page, with progress; read them back here.
      if (url.pathname.endsWith(".zip")) {
        const game = await (await caches.open(GAMES_CACHE)).match(url.pathname);
        return game ?? fetch(req);
      }
      // Engine files: kept on first use, for this engine version.
      const cache = await caches.open(ENGINE_CACHE);
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) event.waitUntil(cache.put(url.pathname, res.clone()));
      return res;
    })(),
  );
});
