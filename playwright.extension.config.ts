import { defineConfig } from "@playwright/test";
import daily from "./playwright.daily.config";
export default defineConfig({ ...daily, testDir: "./tests/extension-e2e", use: { baseURL: "http://127.0.0.1:3100" }, timeout: 60000, outputDir: "/tmp/pepu-extension-e2e" });
