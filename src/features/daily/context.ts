import "server-only";
import { eq } from "drizzle-orm";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { todayIn } from "./domain";

export async function dailyContext() {
  const { user } = await requireOwnerSession();
  const db = getDatabase();
  const [settings] = await db.select().from(preferences).where(eq(preferences.userId, user.id));
  const timezone = settings?.timezone ?? "America/Sao_Paulo";
  return { db, userId: user.id, timezone, today: todayIn(timezone), weekStartsOn: settings?.weekStartsOn ?? 1 };
}
