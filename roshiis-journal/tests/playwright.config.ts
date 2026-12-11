import { defineConfig, devices } from "@playwright/test";

// Desktop on one worker by default; PW_MOBILE=1 switches to a mobile viewport.
const mobile = process.env.PW_MOBILE === "1";

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [["list"], ["html", { outputFolder: "./playwright-report", open: "never" }]],
  use: {
    baseURL: process.env.BASE_URL ?? "http://localhost:3000", // ← edit: app URL
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    acceptDownloads: true,
  },
  projects: [
    mobile
      ? { name: "mobile", use: { ...devices["Pixel 7"] } }
      : { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 900 } } },
  ],
});
