// wasmr service worker: serves engine files and game packages from Cache Storage.
// The page downloads packages with progress and stores them; this worker only reads
// them back for the engine, and caches small engine files on first use.
// CACHE_VERSION is filled in at build time from src/version.ts (vite.config.ts).
const CACHE_VERSION = "__CACHE_VERSION__";

// A new version waits until the page asks it to take over (the owner's choice: prompt to reload,
// never swap code under a running game). The very first install has nothing to replace and activates at once.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

// Extensionless, like every page URL: Cloudflare Pages redirects "/x.html" to "/x", and a
// redirected response cannot be used to answer a navigation.
const OFFLINE_PAGE = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((cache) => cache.add(OFFLINE_PAGE)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        // Keep this version's caches (game files, and pieces of an unfinished download).
        if (key.startsWith("wasmr-") && !key.startsWith(CACHE_VERSION)) await caches.delete(key);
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
      const cache = await caches.open(CACHE_VERSION);
      const hit = await cache.match(url.pathname);
      if (hit) return hit;
      const res = await fetch(req);
      // Large .zip packages are stored by the page with progress; cache the rest here.
      if (res.ok && !url.pathname.endsWith(".zip")) cache.put(url.pathname, res.clone());
      return res;
    })(),
  );
});
