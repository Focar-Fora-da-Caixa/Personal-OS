import { and, asc, eq, gte, lte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { civilDate } from "@/features/daily/domain";
import { calendarMonthWindow } from "@/features/calendar/domain";
import { habitPeriod } from "@/features/daily/habit-period";

export async function readHabitCalendar(db: MySql2Database<typeof s>, userId: string, id: string, date: string, weekStartsOn: number) {
  civilDate.parse(date);
  const [habit] = await db.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, id)));
  if (!habit) return undefined;
  const window = calendarMonthWindow(date, "UTC", weekStartsOn);
  const [schedules, pauses] = await Promise.all([
    db.select().from(s.habitSchedules).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.habitId, id))).orderBy(asc(s.habitSchedules.effectiveFrom)),
    db.select().from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.habitId, id))).orderBy(asc(s.habitPauses.startsOn)),
  ]);
  const selectedRule = schedules.find(rule => rule.effectiveFrom <= date && (!rule.effectiveUntil || rule.effectiveUntil >= date));
  const from = [window.startsOn, selectedRule ? habitPeriod(selectedRule, date).startsOn : date].sort()[0];
  const startsOn = from < "1900-01-01" ? "1900-01-01" : from;
  const endsOn = window.endsOn > "2199-12-31" ? "2199-12-31" : window.endsOn;
  const logs = await db.select().from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), eq(s.habitLogs.habitId, id), gte(s.habitLogs.date, startsOn), lte(s.habitLogs.date, endsOn))).orderBy(asc(s.habitLogs.date));
  return { habit, schedules, pauses, logs, window };
}
