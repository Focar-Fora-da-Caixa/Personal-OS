import { resolveTaskTiming, taskTimeRange, type TaskTimingPatch } from "./task-timing";
import { habitRecordingMode, validateHabitRecording, type HabitRecordingMode } from "./habit-recording";
import { habitPeriod, sumQuantities, quantityUnits, type HabitFrequency } from "./habit-period";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { materializeRecurrences } from "@/features/routines/repository";
import { isHabitDay, shiftDate } from "./domain";

type Database = MySql2Database<typeof s>;
type PlanningTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
import { DomainError as DailyError } from "@/lib/domain-error";
export { DomainError as DailyError } from "@/lib/domain-error";
const conflict = () => new DailyError("Este registro mudou em outra aba. Recarregue para continuar.");

export async function listTasks(db: Database, userId: string) {
  await materializeRecurrences(db, userId);
  return db.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt))).orderBy(desc(s.tasks.createdAt));
}
export async function captureTask(db: Database, userId: string, input: Parameters<typeof writeCapturedTask>[2]) {
  return db.transaction(tx => writeCapturedTask(tx, userId, input));
}
export async function writeCapturedTask(tx: PlanningTransaction, userId: string, input: { title: string; scheduledDate: string | null; projectId?: string | null; goalId?: string | null; areaId?: string | null; description?: string; scheduledTime?: string | null; durationMinutes?: number | null }) {
  const id = randomUUID();
  const status = input.scheduledDate ? "todo" as const : "inbox" as const;
  let areaId: string | null = input.areaId ?? null;
  if (areaId) { const [area] = await tx.select({ id: s.areas.id }).from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, areaId), isNull(s.areas.archivedAt))); if (!area) throw new DailyError("Área não encontrada."); }
  if (input.projectId) {
    const [project] = await tx.select().from(s.projects).where(and(eq(s.projects.userId, userId), eq(s.projects.id, input.projectId), isNull(s.projects.archivedAt)));
    if (!project) throw new DailyError("Projeto não encontrado.");
    areaId ??= project.areaId;
  }
  const { goalId, ...taskInput } = input;
  if (goalId) {
    const [goal] = await tx.select().from(s.goals).where(and(eq(s.goals.userId, userId), eq(s.goals.id, goalId), isNull(s.goals.archivedAt))).for("update");
    if (!goal || goal.status === "canceled" || goal.status === "completed") throw new DailyError("Escolha uma meta disponível para novas ações.");
    areaId ??= goal.areaId;
  }
  if (input.scheduledTime) { const [settings] = await tx.select({ timezone: s.preferences.timezone }).from(s.preferences).where(eq(s.preferences.userId, userId)); taskTimeRange(input.scheduledDate!, resolveTaskTiming(input.scheduledDate, input), settings?.timezone ?? "America/Sao_Paulo"); }
  await tx.insert(s.tasks).values({ id, userId, ...taskInput, projectId: input.projectId ?? null, areaId, status });
  if (goalId) await tx.insert(s.taskGoals).values({ userId, taskId: id, goalId });
  await tx.insert(s.taskEvents).values({ id: randomUUID(), userId, taskId: id, kind: "created", details: { status, scheduledDate: input.scheduledDate } });
  return id;
}

export async function updateTask(db: Database, userId: string, input: Parameters<typeof writeTaskUpdate>[2]) {
  return db.transaction(tx => writeTaskUpdate(tx, userId, input));
}
export async function writeTaskUpdate(tx: PlanningTransaction, userId: string, input: { id: string; expectedVersion: number; title: string; description: string; scheduledDate: string | null; status: typeof s.tasks.$inferSelect.status; archive: "yes" | "no" } & TaskTimingPatch) {
  const [current] = await tx.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, input.id), isNull(s.tasks.archivedAt))).for("update");
  if (!current || current.version !== input.expectedVersion) throw conflict();
  const status = input.scheduledDate && input.status === "inbox" ? "todo" : input.status;
  const timing = resolveTaskTiming(input.scheduledDate, input, current);
  if (timing.scheduledTime && (current.scheduledDate !== input.scheduledDate || current.scheduledTime !== timing.scheduledTime || current.durationMinutes !== timing.durationMinutes)) {
    const [settings] = await tx.select({ timezone: s.preferences.timezone }).from(s.preferences).where(eq(s.preferences.userId, userId));
    taskTimeRange(input.scheduledDate!, timing, settings?.timezone ?? "America/Sao_Paulo");
  }
  const [result] = await tx.update(s.tasks).set({ title: input.title, description: input.description, scheduledDate: input.scheduledDate, ...timing, status,
    completedAt: status === "done" ? current.completedAt ?? new Date() : null,
    archivedAt: input.archive === "yes" ? new Date() : null, version: current.version + 1,
  }).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, input.id), eq(s.tasks.version, input.expectedVersion)));
  if (result.affectedRows !== 1) throw conflict();
  if (current.scheduledDate !== input.scheduledDate || input.archive === "yes" || status === "canceled") {
    await tx.delete(s.dailyPriorities).where(and(eq(s.dailyPriorities.userId, userId), eq(s.dailyPriorities.taskId, input.id)));
    const oldWeekly = await tx.select({ planId: s.weeklyPriorities.planId }).from(s.weeklyPriorities).innerJoin(s.weeklyPlans, and(eq(s.weeklyPlans.userId, s.weeklyPriorities.userId), eq(s.weeklyPlans.id, s.weeklyPriorities.planId))).where(and(eq(s.weeklyPriorities.userId, userId), eq(s.weeklyPriorities.taskId, input.id)));
    for (const priority of oldWeekly) {
      const [week] = await tx.select().from(s.weeklyPlans).where(and(eq(s.weeklyPlans.userId, userId), eq(s.weeklyPlans.id, priority.planId)));
      if (input.archive === "yes" || status === "canceled" || !input.scheduledDate || input.scheduledDate < week.startsOn || input.scheduledDate > week.endsOn) await tx.delete(s.weeklyPriorities).where(and(eq(s.weeklyPriorities.userId, userId), eq(s.weeklyPriorities.planId, priority.planId), eq(s.weeklyPriorities.taskId, input.id)));
    }
  }
  await tx.insert(s.taskEvents).values({ id: randomUUID(), userId, taskId: input.id, kind: input.archive === "yes" ? "archived" : "updated", details: { status, scheduledDate: input.scheduledDate, ...timing } });
}

export async function readPlan(db: Pick<Database, "select">, userId: string, date: string) {
  const [plan] = await db.select().from(s.dailyPlans).where(and(eq(s.dailyPlans.userId, userId), eq(s.dailyPlans.date, date)));
  const priorities = plan ? await db.select().from(s.dailyPriorities).where(and(eq(s.dailyPriorities.userId, userId), eq(s.dailyPriorities.planId, plan.id))).orderBy(asc(s.dailyPriorities.slot)) : [];
  return { plan, priorities };
}

export async function savePlan(db: Database, userId: string, timezone: string, input: { date: string; expectedVersion: number; notes: string; main: string; secondary1: string; secondary2: string; secondary3: string }) {
  return db.transaction(tx => writePlan(tx, userId, timezone, input));
}
export async function writePlan(tx: PlanningTransaction, userId: string, timezone: string, input: { date: string; expectedVersion: number; notes: string; main: string; secondary1: string; secondary2: string; secondary3: string }) {
  const selected = [input.main, input.secondary1, input.secondary2, input.secondary3].map((taskId, slot) => ({ taskId, slot })).filter(value => value.taskId);
  if (new Set(selected.map(value => value.taskId)).size !== selected.length) throw new DailyError("Escolha tarefas diferentes para cada prioridade.");
  // Serialize only this owner's planning writes, including first creation of a date.
  await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  const [existing] = await tx.select().from(s.dailyPlans).where(and(eq(s.dailyPlans.userId, userId), eq(s.dailyPlans.date, input.date))).for("update");
  if ((existing?.version ?? 0) !== input.expectedVersion) throw conflict();
  const id = existing?.id ?? randomUUID();
  for (const item of [...selected].sort((a, b) => a.taskId.localeCompare(b.taskId))) {
    const [task] = await tx.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, item.taskId), isNull(s.tasks.archivedAt))).for("update");
    if (!task || task.scheduledDate !== input.date || task.status === "canceled") throw new DailyError("As prioridades devem ser tarefas deste dia. Recarregue a lista.");
  }
  if (!existing) await tx.insert(s.dailyPlans).values({ id, userId, date: input.date, timezone, notes: input.notes });
  else await tx.update(s.dailyPlans).set({ notes: input.notes, version: existing.version + 1 }).where(and(eq(s.dailyPlans.userId, userId), eq(s.dailyPlans.id, id)));
  await tx.delete(s.dailyPriorities).where(and(eq(s.dailyPriorities.userId, userId), eq(s.dailyPriorities.planId, id)));
  if (selected.length) await tx.insert(s.dailyPriorities).values(selected.map(item => ({ ...item, userId, planId: id })));
  return { id, version: (existing?.version ?? 0) + 1 };
}

export async function createHabit(db: Database, userId: string, timezone: string, date: string, input: { recordingMode?: HabitRecordingMode; name: string; areaId: string; frequency: HabitFrequency; weekStartsOn?: number; weekdays: number[]; target: string; unit: string }) {
  return db.transaction(tx => createHabitInTransaction(tx, userId, timezone, date, input));
}
export async function createHabitInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, timezone: string, date: string, input: { recordingMode?: HabitRecordingMode; name: string; areaId: string; frequency: HabitFrequency; weekStartsOn?: number; weekdays: number[]; target: string; unit: string }) {
  validateHabitRecording(input);
  const id = randomUUID();
    const [area] = await tx.select().from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, input.areaId), isNull(s.areas.archivedAt)));
    if (!area) throw new DailyError("Escolha uma área da sua vida.");
    await tx.insert(s.habits).values({ id, userId, name: input.name, areaId: input.areaId, startedOn: date });
    await tx.insert(s.habitSchedules).values({ id: randomUUID(), userId, habitId: id, recordingMode: input.recordingMode ?? null, effectiveFrom: date, frequency: input.frequency, weekStartsOn: input.weekStartsOn ?? 1, weekdays: [...new Set(input.weekdays)], timezone, target: input.target, unit: input.unit });

  return id;
}
export async function listHabitDays(db: Pick<Database, "select">, userId: string, date: string) {
  const rows = await db.select({ habit: s.habits, schedule: s.habitSchedules }).from(s.habits).innerJoin(s.habitSchedules, and(eq(s.habits.userId, s.habitSchedules.userId), eq(s.habits.id, s.habitSchedules.habitId)))
    .where(and(eq(s.habits.userId, userId), isNull(s.habits.archivedAt), lte(s.habitSchedules.effectiveFrom, date), or(isNull(s.habitSchedules.effectiveUntil), gte(s.habitSchedules.effectiveUntil, date)))).orderBy(asc(s.habits.createdAt));
  const from = rows.map(row => habitPeriod(row.schedule, date).startsOn).sort()[0] ?? date;
  const logs = await db.select().from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), gte(s.habitLogs.date, from), lte(s.habitLogs.date, date)));
  const pauses = await db.select({ habitId: s.habitPauses.habitId }).from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), lte(s.habitPauses.startsOn, date), or(isNull(s.habitPauses.endsOn), gte(s.habitPauses.endsOn, date))));
  const paused = new Set(pauses.map(pause => pause.habitId));
  return rows.filter(row => !paused.has(row.habit.id) && isHabitDay(row.schedule, date)).map(row => {
    const period = habitPeriod(row.schedule, date);
    const total = sumQuantities(logs.filter(log => log.habitId === row.habit.id && log.scheduleId === row.schedule.id && log.date >= period.startsOn && log.date <= period.endsOn).map(log => log.quantity));
    return { ...row, log: logs.find(log => log.habitId === row.habit.id && log.date === date), period: { ...period, total, completed: quantityUnits(total) >= quantityUnits(row.schedule.target) } };
  });
}
export async function recordHabit(db: Database, userId: string, today: string, input: { id: string; date: string; quantity: string; expectedVersion: number }) {
  return db.transaction(tx => recordHabitInTransaction(tx, userId, today, input));
}
export async function recordHabitInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, today: string, input: { id: string; date: string; quantity: string; expectedVersion: number }) {
  if (input.date > today) throw new DailyError("Registre somente hoje ou um dia que já passou.");
    const [habit] = await tx.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id), isNull(s.habits.archivedAt))).for("update");
    if (!habit) throw new DailyError("Hábito não encontrado.");
    const [pause] = await tx.select().from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.habitId, input.id), lte(s.habitPauses.startsOn, input.date), or(isNull(s.habitPauses.endsOn), gte(s.habitPauses.endsOn, input.date))));
    if (pause) throw new DailyError("Este hábito está pausado nessa data.");
    const [schedule] = await tx.select().from(s.habitSchedules).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.habitId, input.id), lte(s.habitSchedules.effectiveFrom, input.date), or(isNull(s.habitSchedules.effectiveUntil), gte(s.habitSchedules.effectiveUntil, input.date))));
    if (!schedule || !isHabitDay(schedule, input.date)) throw new DailyError("Este hábito não estava previsto para esse dia.");
    if (habitRecordingMode(schedule) === "check" && ![0, 1].includes(Number(input.quantity))) throw new DailyError("Use marcar ou desmarcar para este hábito.");
    const [log] = await tx.select().from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), eq(s.habitLogs.habitId, input.id), eq(s.habitLogs.date, input.date)));
    if ((log?.version ?? 0) !== input.expectedVersion) throw conflict();
    const state = quantityUnits(input.quantity) >= quantityUnits(schedule.target) ? "completed" as const : "partial" as const;
    if (log) await tx.update(s.habitLogs).set({ quantity: input.quantity, state, version: log.version + 1 }).where(and(eq(s.habitLogs.userId, userId), eq(s.habitLogs.id, log.id)));
    else await tx.insert(s.habitLogs).values({ id: randomUUID(), userId, habitId: input.id, scheduleId: schedule.id, date: input.date, quantity: input.quantity, state });
}
export async function archiveHabit(db: Database, userId: string, id: string, expectedVersion: number) {
  const [result] = await db.update(s.habits).set({ archivedAt: new Date(), version: sql`${s.habits.version} + 1` }).where(and(eq(s.habits.userId, userId), eq(s.habits.id, id), eq(s.habits.version, expectedVersion), isNull(s.habits.archivedAt)));
  if (result.affectedRows !== 1) throw conflict();
}
export function habitHistory(db: Database, userId: string, date: string) {
  return db.select({ log: s.habitLogs, name: s.habits.name, unit: s.habitSchedules.unit, target: s.habitSchedules.target, frequency: s.habitSchedules.frequency }).from(s.habitLogs)
    .innerJoin(s.habits, and(eq(s.habits.userId, s.habitLogs.userId), eq(s.habits.id, s.habitLogs.habitId)))
    .innerJoin(s.habitSchedules, and(eq(s.habitSchedules.userId, s.habitLogs.userId), eq(s.habitSchedules.id, s.habitLogs.scheduleId)))
    .where(and(eq(s.habitLogs.userId, userId), gte(s.habitLogs.date, shiftDate(date, -29)), lte(s.habitLogs.date, date))).orderBy(desc(s.habitLogs.date), asc(s.habits.name));
}
