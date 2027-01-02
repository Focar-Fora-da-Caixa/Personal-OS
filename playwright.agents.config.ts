import { defineConfig } from "@playwright/test";
import { generateVAPIDKeys } from "web-push";
import daily, { TEST_SECRET } from "./playwright.daily.config";

const webServer = daily.webServer;
if (!webServer || Array.isArray(webServer)) throw new Error("Expected a single local test server.");

const pushKeys = generateVAPIDKeys();

export default defineConfig({
  ...daily,
  testMatch: ["**/reminders.spec.ts", "**/sync.spec.ts", "**/agents-api.spec.ts", "**/multiuser.spec.ts", "**/daily.spec.ts", "**/task-timing.spec.ts"],
  use: { ...daily.use, channel: "chromium" },
  webServer: { ...webServer, env: { ...webServer.env, PEPU_SYNC_SECRET: `${TEST_SECRET}-scheduler`, PEPU_PUSH_PUBLIC_KEY: pushKeys.publicKey, PEPU_PUSH_PRIVATE_KEY: pushKeys.privateKey } },
  outputDir: "/tmp/pepu-agents-e2e",
});
