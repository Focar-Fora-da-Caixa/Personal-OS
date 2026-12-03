import { z } from "zod";

const configSchema = z.object({
  DATABASE_URL: z.url().refine((value) => value.startsWith("mysql://")),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  OWNER_EMAIL: z.email().transform((value) => value.trim().toLowerCase()),
  OWNER_GOOGLE_SUB: z.string().min(1).optional(),
});

export type AppConfig = z.infer<typeof configSchema>;

export function readConfig(input: Record<string, string | undefined> = process.env): { config: AppConfig | null; missing: string[] } {
  const parsed = configSchema.safeParse({ ...input, OWNER_GOOGLE_SUB: input.OWNER_GOOGLE_SUB || undefined });
  if (!parsed.success) {
    return { config: null, missing: [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))] };
  }
  const origin = new URL(parsed.data.BETTER_AUTH_URL);
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
  if ((!isLocal && origin.protocol !== "https:") || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/") {
    return { config: null, missing: ["BETTER_AUTH_URL"] };
  }
  return { config: parsed.data, missing: [] };
}
