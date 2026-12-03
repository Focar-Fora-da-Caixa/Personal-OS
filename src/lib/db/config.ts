import { z } from "zod";

const fieldsSchema = z.object({
  DB_HOST: z.string().trim().min(1),
  DB_PORT: z.coerce.number().int().min(1).max(65535).default(3306),
  DB_NAME: z.string().trim().min(1),
  DB_USER: z.string().trim().min(1),
  DB_PASSWORD: z.string().min(1),
});
const urlSchema = z.url().refine((value) => value.startsWith("mysql://"));
type Connection = { uri: string } | { host: string; port: number; database: string; user: string; password: string };

export function readDatabaseConfig(input: Record<string, string | undefined> = process.env): { config: Connection | null; missing: string[] } {
  if (input.DATABASE_URL) {
    const parsed = urlSchema.safeParse(input.DATABASE_URL);
    return parsed.success ? { config: { uri: parsed.data }, missing: [] } : { config: null, missing: ["DATABASE_URL"] };
  }
  const parsed = fieldsSchema.safeParse({ ...input, DB_PORT: input.DB_PORT || undefined });
  if (!parsed.success) return { config: null, missing: [...new Set(parsed.error.issues.map((issue) => String(issue.path[0])))] };
  const { DB_HOST: host, DB_PORT: port, DB_NAME: database, DB_USER: user, DB_PASSWORD: password } = parsed.data;
  return { config: { host, port, database, user, password }, missing: [] };
}
