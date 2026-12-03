import { and, asc, eq, isNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "@/lib/db/schema";

// Called only with the session owner; used by all views of life areas.
export function listUserAreas(db: MySql2Database<typeof schema>, userId: string) {
  return db.select().from(schema.areas).where(and(eq(schema.areas.userId, userId), isNull(schema.areas.archivedAt))).orderBy(asc(schema.areas.sortOrder));
}
