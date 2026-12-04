import { z } from "zod";
import { readDatabaseConfig } from "./db/config";

const configSchema = z.object({
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  // Legacy deployment fields are optional and no longer restrict public sign-in.
  OWNER_EMAIL: z.email().transform((value) => value.trim().toLowerCase()).optional(),
  OWNER_GOOGLE_SUB: z.string().min(1).optional(),
});

export type AppConfig = z.infer<typeof configSchema>;

export function readConfig(input: Record<string, string | undefined> = process.env): { config: AppConfig | null; missing: string[] } {
  const parsed = configSchema.safeParse({ ...input, OWNER_EMAIL: input.OWNER_EMAIL || undefined, OWNER_GOOGLE_SUB: input.OWNER_GOOGLE_SUB || undefined });
  const database = readDatabaseConfig(input);
  if (!parsed.success || !database.config) {
    return { config: null, missing: [...new Set([...(parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0]))), ...database.missing])] };
  }
  const origin = new URL(parsed.data.BETTER_AUTH_URL);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if ((!isLocal && origin.protocol !== "https:") || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/") {
    return { config: null, missing: ["BETTER_AUTH_URL"] };
  }
  return { config: parsed.data, missing: [] };
}
