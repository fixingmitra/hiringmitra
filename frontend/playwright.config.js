import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 60000,
  use: {
    actionTimeout: 9000,
    channel: process.env.BROWSER_CHANNEL || "chrome",
    baseURL: "http://127.0.0.1:4174",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4174 --strictPort",
    url: "http://127.0.0.1:4174",
    env: { VITE_API_URL: "http://127.0.0.1:4175" },
  },
});
