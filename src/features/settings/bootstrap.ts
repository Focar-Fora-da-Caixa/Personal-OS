import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "@/lib/db/schema";
import { DEFAULT_AREAS, DEFAULT_VALUES } from "./defaults";

export async function ensureUserDefaults(db: MySql2Database<typeof schema>, userId: string) {
  await db.transaction(async (tx) => {
    await tx.insert(schema.preferences).values({ userId }).onDuplicateKeyUpdate({ set: { updatedAt: sql`updated_at` } });
    await tx.insert(schema.personalValues).values(DEFAULT_VALUES.map((value, sortOrder) => ({
      ...value, id: randomUUID(), userId, sortOrder,
    }))).onDuplicateKeyUpdate({ set: { updatedAt: sql`updated_at` } });
    await tx.insert(schema.areas).values(DEFAULT_AREAS.map((area, sortOrder) => ({
      ...area, id: randomUUID(), userId, sortOrder,
    }))).onDuplicateKeyUpdate({ set: { updatedAt: sql`updated_at` } });
  });
}
