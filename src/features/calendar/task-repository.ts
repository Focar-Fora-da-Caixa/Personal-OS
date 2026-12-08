import "server-only";
import { and, asc, eq, gte, isNotNull, isNull, lte, ne } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import type { Database } from "./repository";
import type { calendarWindow } from "./domain";
import { shiftDate } from "@/features/daily/domain";
import { taskAgenda } from "./task-agenda";
export async function readTaskAgenda(db: Database, userId: string, window: ReturnType<typeof calendarWindow>) {
  // Blocks last at most 24 hours; include the preceding start date for night work.
  const from = window.startsOn > "1900-01-01" ? shiftDate(window.startsOn, -1) : "1900-01-01";
  const tasks = await db.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), ne(s.tasks.status, "canceled"), isNotNull(s.tasks.scheduledTime), gte(s.tasks.scheduledDate, from), lte(s.tasks.scheduledDate, window.endsOn))).orderBy(asc(s.tasks.scheduledDate), asc(s.tasks.scheduledTime), asc(s.tasks.id));
  return taskAgenda(tasks, window);
}
