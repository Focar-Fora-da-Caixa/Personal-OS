import { and, asc, eq, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { listUserAreas } from "@/features/settings/repository";
import { listTasks, listHabitDays, readPlan } from "@/features/daily/repository";
import { readActiveDays } from "@/features/consistency/repository";
import { financeSummary } from "@/features/finance/repository";
import { readGoalJourneys, readWeek } from "@/features/planning/repository";
import { homeDrive } from "@/features/drive/repository";
import { homeLayoutInput, normalizeHomeLayout, type HomeLayout } from "./domain";

type Database = MySql2Database<typeof s>;
export async function saveHomeLayout(db: Database, userId: string, raw: unknown) {
  const input = homeLayoutInput.parse(raw);
  const [result] = await db.update(s.preferences).set({ homeLayout: normalizeHomeLayout(input.layout), version: sql`${s.preferences.version} + 1` }).where(and(eq(s.preferences.userId, userId), eq(s.preferences.version, input.expectedVersion)));
  if (result.affectedRows !== 1) throw new DomainError("Suas preferências mudaram em outra aba. Recarregue antes de salvar; suas escolhas foram preservadas.");
}
export async function readHomeData(db: Database, userId: string, today: string, timezone: string, layout: HomeLayout, weekStartsOn = 1) {
  const visible = new Set(layout.widgets.filter(widget => widget.visible).map(widget => widget.id));
  const [values, areas, allTasks, habits, plan, activeDays, files, financial, sheet, week] = await Promise.all([
    visible.has("values") ? db.select().from(s.personalValues).where(eq(s.personalValues.userId, userId)).orderBy(asc(s.personalValues.sortOrder)) : [],
    visible.has("areas") ? listUserAreas(db, userId) : [],
    visible.has("tasks") || visible.has("goals") || visible.has("weekly") ? listTasks(db, userId) : [],
    visible.has("habits") ? listHabitDays(db, userId, today) : [],
    visible.has("tasks") ? readPlan(db, userId, today) : { plan: undefined, priorities: [] },
    visible.has("progression") ? readActiveDays(db, userId, today, timezone) : [],
    visible.has("files") ? homeDrive(db, userId) : [],
    visible.has("finance") ? financeSummary(db, userId, today.slice(0, 7), today) : null,
    visible.has("finance") ? db.select({ sheetId: s.googleSheetBindings.sheetId }).from(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId, userId)) : [],
    visible.has("weekly") ? readWeek(db, userId, today, weekStartsOn) : null,
  ]);
  const journeys = visible.has("goals") ? await readGoalJourneys(db, userId, allTasks, today, timezone) : [];
  const tasks = allTasks.filter(task => task.scheduledDate === today && task.status !== "canceled");
  const main = tasks.find(task => task.id === plan.priorities.find(priority => priority.slot === 0)?.taskId);
  const weekly = week ? {
    ...week,
    tasks: week.priorities.flatMap(priority => {
      const task = allTasks.find(task => task.id === priority.taskId && task.status !== "canceled" && task.scheduledDate && task.scheduledDate >= week.startsOn && task.scheduledDate <= week.endsOn);
      return task ? [task] : [];
    }),
  } : null;
  return { financial, sheetAvailable: sheet[0]?.sheetId != null, weekly, values, areas, tasks, habits, activeDays, files, journeys, main };
}
