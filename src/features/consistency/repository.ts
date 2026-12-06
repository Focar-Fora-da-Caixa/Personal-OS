import { and, eq, gt, gte, isNotNull, isNull, lte, ne, or } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { todayIn } from "@/features/daily/domain";
import { buildConsistency, consistencyWindow } from "./domain";

export async function readActiveDays(db: MySql2Database<typeof s>, userId: string, today: string, timezone: string) {
  const [habitDays, completedTasks, studyDays] = await Promise.all([
    db.selectDistinct({ date: s.habitLogs.date }).from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), lte(s.habitLogs.date, today), gt(s.habitLogs.quantity, "0"), ne(s.habitLogs.state, "skipped"))),
    db.select({ completedAt: s.tasks.completedAt }).from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.status, "done"), isNotNull(s.tasks.scheduledDate), isNotNull(s.tasks.completedAt))),
    db.selectDistinct({ date: s.studySessions.date }).from(s.studySessions).where(and(eq(s.studySessions.userId, userId), lte(s.studySessions.date, today), gt(s.studySessions.durationMinutes, 0))),
  ]);
  return [...new Set([...studyDays.map(row => row.date), ...habitDays.map(row => row.date), ...completedTasks.filter(row => row.completedAt).map(row => todayIn(timezone, row.completedAt!))])].filter(date => date <= today);
}

export async function readConsistency(db: MySql2Database<typeof s>, userId: string, today: string, timezone: string, weekStartsOn: number) {
  const window = consistencyWindow(today, weekStartsOn);
  const [activeDates, plannedTasks, schedules, pauses, logs] = await Promise.all([
    readActiveDays(db, userId, today, timezone),
    db.select({ date: s.tasks.scheduledDate }).from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), ne(s.tasks.status, "canceled"), gte(s.tasks.scheduledDate, window.week), lte(s.tasks.scheduledDate, window.days[6]))),
    db.select({ rule: s.habitSchedules, archivedAt: s.habits.archivedAt }).from(s.habitSchedules).innerJoin(s.habits, and(eq(s.habits.userId, s.habitSchedules.userId), eq(s.habits.id, s.habitSchedules.habitId))).where(and(eq(s.habitSchedules.userId, userId), lte(s.habitSchedules.effectiveFrom, window.days[6]), or(isNull(s.habitSchedules.effectiveUntil), gte(s.habitSchedules.effectiveUntil, window.readSince)))),
    db.select({ habitId: s.habitPauses.habitId, startsOn: s.habitPauses.startsOn, endsOn: s.habitPauses.endsOn }).from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), lte(s.habitPauses.startsOn, window.days[6]), or(isNull(s.habitPauses.endsOn), gte(s.habitPauses.endsOn, window.readSince)))),
    db.select({ scheduleId: s.habitLogs.scheduleId, date: s.habitLogs.date, quantity: s.habitLogs.quantity, state: s.habitLogs.state }).from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), gte(s.habitLogs.date, window.readSince), lte(s.habitLogs.date, today))),
  ]);
  return buildConsistency({ today, weekStartsOn, activeDates, plannedTaskDates: plannedTasks.map(row => row.date!), schedules: schedules.map(({ rule, archivedAt }) => ({ ...rule, archivedOn: archivedAt ? todayIn(timezone, archivedAt) : null })), pauses, logs });
}
