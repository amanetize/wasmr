import { defineConfig } from "@playwright/test";

// Smoke tests against the site as it will be hosted (built, staged with the engine, served with
// the production headers). Uses the installed Google Chrome, so no browser download is needed.
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  // One retry in CI, so a one-off timing failure does not block a deploy; Playwright still reports the test as flaky.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:8090",
    channel: "chrome",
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
  webServer: {
    command: "../scripts/serve-site.sh 8090",
    url: "http://127.0.0.1:8090/",
    timeout: 120_000,
    reuseExistingServer: true,
  },
});
