import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { ENGINE_CACHE_PREFIX, GAMES_CACHE, PIECES_CACHE } from "./src/version";

/** Engine cache name: a hash of every engine file the service worker stores. */
function engineCacheName(): string {
  const h = createHash("sha256");
  for (const f of ["boxedwine.js", "boxedwine.wasm", "boxedwine-shell.js", "boxedwine.css", "fsfs.js"]) {
    h.update(readFileSync(resolve(__dirname, "../engine/jit", f)));
  }
  h.update(readFileSync(resolve(__dirname, "public/engine/guard.js")));
  h.update(readFileSync(resolve(__dirname, "public/offline.html")));
  return ENGINE_CACHE_PREFIX + h.digest("hex").slice(0, 12);
}

/** Emit /sw.js from sw.template.js with the cache names filled in. */
function serviceWorker(): Plugin {
  return {
    name: "wasmr-service-worker",
    generateBundle() {
      const source = readFileSync(resolve(__dirname, "sw.template.js"), "utf8")
        .replace("__ENGINE_CACHE__", engineCacheName())
        .replace("__GAMES_CACHE__", GAMES_CACHE)
        .replace("__PIECES_CACHE__", PIECES_CACHE);
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

/** Emit /sitemap.xml: the public pages plus one page per game in /profiles. */
function sitemap(): Plugin {
  return {
    name: "wasmr-sitemap",
    generateBundle() {
      const ids = readdirSync(resolve(__dirname, "../profiles"))
        .filter((f) => f.endsWith(".json"))
        .map((f) => JSON.parse(readFileSync(resolve(__dirname, "../profiles", f), "utf8")).id as string)
        .sort();
      const paths = ["/", "/storage", "/about", ...ids.map((id) => `/game?game=${encodeURIComponent(id)}`)];
      const urls = paths.map((p) => `  <url><loc>https://wasmr.pages.dev${p.replace(/&/g, "&amp;")}</loc></url>`).join("\n");
      const source = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source });
    },
  };
}

export default defineConfig({
  plugins: [serviceWorker(), sitemap()],
  test: { include: ["src/**/*.test.ts", "test/**/*.test.ts"], environment: "node" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        play: resolve(__dirname, "play.html"),
        game: resolve(__dirname, "game.html"),
        storage: resolve(__dirname, "storage.html"),
        about: resolve(__dirname, "about.html"),
        notFound: resolve(__dirname, "404.html"),
      },
    },
  },
});
