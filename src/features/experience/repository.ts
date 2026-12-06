import { and, eq, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { favoritesInput, nicknameInput } from "./domain";

export async function updateExperience(db: MySql2Database<typeof schema>, userId: string, kind: "nickname" | "favorites", raw: unknown) {
  const values = kind === "nickname" ? nicknameInput.parse(raw) : favoritesInput.parse(raw);
  const patch = "nickname" in values ? { nickname: values.nickname } : { mobileFavorites: values.favorites };
  const [result] = await db.update(schema.preferences).set({ ...patch, version: sql`${schema.preferences.version} + 1` }).where(and(eq(schema.preferences.userId, userId), eq(schema.preferences.version, values.expectedVersion)));
  if (result.affectedRows !== 1) throw new DomainError("Suas preferências mudaram em outra aba. Recarregue e tente novamente.");
}
