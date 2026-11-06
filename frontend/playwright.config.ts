import { defineConfig, devices } from "@playwright/test";

const app = "http://127.0.0.1:4182";
const fixture = "http://127.0.0.1:4181";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: app,
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  webServer: [
    { command: "node tests/mock-api.mjs", url: fixture + "/health", reuseExistingServer: false },
    {
      command: "node scripts/start.mjs",
      env: { PORT: "4182", SHOP_API_URL: fixture, SHOP_SITE_URL: "https://landor-shop.ru" },
      url: app,
      timeout: 30_000,
      reuseExistingServer: false,
    },
  ],
});
