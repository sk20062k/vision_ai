import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  workers: 1,
  reporter: "line",
  use: {
    baseURL: "http://localhost:5180",
    viewport: { width: 1600, height: 950 },
    // Set CHROME_PATH to use a browser that is already installed.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: { command: "npx vite", url: "http://localhost:5180", reuseExistingServer: true },
});
