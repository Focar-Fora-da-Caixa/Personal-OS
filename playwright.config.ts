import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "**/*.spec.ts",
  testIgnore: "**/._*",
  use: { baseURL: "http://127.0.0.1:3000", browserName: "chromium", channel: "chrome" },
  reporter: "list",
});
