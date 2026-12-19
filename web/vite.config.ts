import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { CACHE_VERSION } from "./src/version";

/** Emit /sw.js from sw.template.js with the one shared cache version filled in. */
function serviceWorker(): Plugin {
  return {
    name: "wasmr-service-worker",
    generateBundle() {
      const source = readFileSync(resolve(__dirname, "sw.template.js"), "utf8").replace("__CACHE_VERSION__", CACHE_VERSION);
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

export default defineConfig({
  plugins: [serviceWorker()],
  test: { include: ["src/**/*.test.ts"], environment: "node" },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, "index.html"),
        play: resolve(__dirname, "play.html"),
        game: resolve(__dirname, "game.html"),
        storage: resolve(__dirname, "storage.html"),
        notFound: resolve(__dirname, "404.html"),
      },
    },
  },
});
