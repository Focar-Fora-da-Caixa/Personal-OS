import { defineConfig } from "@playwright/test";
import daily from "./playwright.daily.config";
export default defineConfig({ ...daily, testMatch: ["**/agents-api.spec.ts", "**/multiuser.spec.ts", "**/daily.spec.ts", "**/task-timing.spec.ts"], use: { ...daily.use, channel: "chromium" }, outputDir: "/tmp/pepu-agents-e2e" });
