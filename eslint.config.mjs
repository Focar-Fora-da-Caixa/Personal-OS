import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import uiActions from "./eslint-rules/ui-actions.mjs";
import uiFoundation from "./eslint-rules/ui-foundation.mjs";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/**/*.tsx"],
    ignores: ["src/components/ui/action-link.tsx", "src/components/ui/action-button.tsx", "src/components/ui/headings.tsx", "src/components/ui/action-group.tsx"],
    plugins: { "pepu-ui": { rules: { "shared-actions": uiActions } } },
    rules: { "pepu-ui/shared-actions": "error" },
  },
  {
    files: ["src/**/*.tsx"],
    plugins: { "pepu-foundation": { rules: { primitives: uiFoundation } } },
    rules: { "pepu-foundation/primitives": "error" },
  },
  globalIgnores([".next/**", "db/migrations/meta/**", "next-env.d.ts", "**/._*", "test-results/**", "playwright-report/**"]),
]);
