import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

// Test-only auth lives in the isolated MariaDB test database. No login bypass
// or fixture route is included in the application.
export const TEST_SECRET = "personal-os-local-e2e-only-secret-2026";
export const TEST_OWNER = "daily-ui@example.com";
export default defineConfig({
  testDir: "./tests/daily-e2e",
  outputDir: path.join(tmpdir(), "personal-os-daily-e2e"),
  testMatch: "**/*.spec.ts",
  testIgnore: "**/._*",
  workers: 1,
  use: { actionTimeout: 10000, baseURL: "http://127.0.0.1:3100", browserName: "chromium", channel: "chrome" },
  reporter: "list",
  webServer: {
    command: "npm run start:local -- --port 3100",
    url: "http://127.0.0.1:3100/login",
    reuseExistingServer: false,
    env: { NODE_OPTIONS: `--require ${JSON.stringify(path.resolve("tests/daily-e2e/google-source-transport.cjs"))}`, DATABASE_URL: process.env.DATABASE_URL ?? "", BETTER_AUTH_URL: "http://127.0.0.1:3100", BETTER_AUTH_SECRET: TEST_SECRET, OWNER_EMAIL: TEST_OWNER, OWNER_GOOGLE_SUB: "", GOOGLE_CLIENT_ID: "local-test-client", GOOGLE_CLIENT_SECRET: "local-test-secret", GOOGLE_PICKER_API_KEY: "test-picker-public-browser-key", GOOGLE_PROJECT_NUMBER: "123456789" },
  },
});
