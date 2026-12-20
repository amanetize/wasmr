import { defineConfig } from "@playwright/test";

// Browser tests against the site as it will be hosted (built, staged with the engine, served with
// the production headers). Uses the browsers installed on the machine, so no browser download is needed:
// Google Chrome by default, or the channels listed in WASMR_BROWSERS (for example "chrome,msedge").
// WASMR_SITE serves an already staged site instead of building one.
const channels = (process.env.WASMR_BROWSERS ?? "chrome").split(",").map((c) => c.trim());
const site = process.env.WASMR_SITE;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000 * Number(process.env.WASMR_SLOW ?? 1),
  // One retry in CI, so a one-off timing failure does not block a deploy; Playwright still reports the test as flaky.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:8090",
    viewport: { width: 1440, height: 900 },
    // Start every test with a fixed processor score, as if the speed test had just run.
    // A shared CI machine scores very differently from run to run, and the speed rule
    // itself is covered by unit tests (src/device.test.ts).
    storageState: {
      cookies: [],
      origins: [
        {
          origin: "http://127.0.0.1:8090",
          localStorage: [{ name: "wasmr.cpuScore", value: JSON.stringify({ score: 1, at: Date.now() }) }],
        },
      ],
    },
    // CI machines have no GPU: let Chrome draw WebGL in software so the games can start.
    launchOptions: process.env.CI ? { args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] } : {},
  },
  projects: channels.map((channel) => ({ name: channel, use: { channel } })),
  webServer: {
    command: site ? `node ../scripts/static-server.mjs --root ${site} --port 8090` : "../scripts/serve-site.sh 8090",
    url: "http://127.0.0.1:8090/",
    timeout: 120_000,
    reuseExistingServer: true,
  },
});
