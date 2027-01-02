import { validateHabitRecording } from "@/features/daily/habit-recording";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, isNull, lte, or, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { shiftDate, todayIn } from "@/features/daily/domain";
import { occurrenceDates, RECURRENCE_WINDOW_DAYS, type pauseInput, type recurrenceInput, type recurrenceEditInput, type scheduleInput } from "./domain";

type Database = MySql2Database<typeof s>;
const conflict = () => new DomainError("Esta configuração mudou em outra aba. Recarregue para continuar.");
const MAX_ACTIVE_RULES = 50;
type Reader = Pick<Database, "select">;
async function recurrenceArea(db: Reader, userId: string, input: { areaId: string | null; projectId: string | null }, previous?: { areaId: string | null; projectId: string | null }) {
  let areaId = input.areaId;
  if (input.projectId) {
    const [project] = await db.select().from(s.projects).where(and(eq(s.projects.userId, userId), eq(s.projects.id, input.projectId)));
    if (!project || (project.archivedAt && previous?.projectId !== project.id)) throw new DomainError("Escolha um projeto ativo.");
    areaId ??= project.areaId;
  }
  if (areaId) {
    const [area] = await db.select().from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, areaId)));
    if (!area || (area.archivedAt && previous?.areaId !== areaId)) throw new DomainError("Escolha uma área ativa.");
  }
  return areaId;
}
export function listRecurrences(db: Database, userId: string) {
  return db.select().from(s.taskRecurrenceRules).where(eq(s.taskRecurrenceRules.userId, userId)).orderBy(desc(s.taskRecurrenceRules.createdAt));
}
export async function createRecurrence(db: Database, userId: string, timezone: string, weekStartsOn: number, input: z.infer<typeof recurrenceInput>) {
  return db.transaction(tx => createRecurrenceInTransaction(tx, userId, timezone, weekStartsOn, input));
}
export async function createRecurrenceInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, timezone: string, weekStartsOn: number, input: z.infer<typeof recurrenceInput>) {
  if (input.startsOn < todayIn(timezone)) throw new DomainError("Comece hoje ou em uma data futura. A série não cria tarefas retroativas.");
  const id = randomUUID();
    const [{ count }] = await tx.select({ count: sql<number>`count(*)` }).from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.active, true), or(isNull(s.taskRecurrenceRules.endsOn), gte(s.taskRecurrenceRules.endsOn, todayIn(timezone)))));
    if (Number(count) >= MAX_ACTIVE_RULES) throw new DomainError("Pause uma série antes de criar outra. O limite inicial é de 50 séries ativas.");
    const areaId = await recurrenceArea(tx, userId, input);
    await tx.insert(s.taskRecurrenceRules).values({ ...input, id, userId, areaId, weekdays: [...new Set(input.weekdays)], timezone, weekStartsOn, nextGenerationOn: input.startsOn });

  return id;
}

export async function editRecurrence(db: Database, userId: string, input: z.infer<typeof recurrenceEditInput>) {
  const { id, expectedVersion } = input;
  await db.transaction(async tx => {
    const [rule] = await tx.select().from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.id, id))).for("update");
    if (!rule || rule.version !== expectedVersion) throw conflict();
    if (input.endsOn && input.endsOn < rule.startsOn) throw new DomainError("A data final não pode ser anterior à primeira data da série.");
    const today = todayIn(rule.timezone);
    if (rule.active && rule.endsOn && rule.endsOn < today && (!input.endsOn || input.endsOn >= today)) {
      const [{ count }] = await tx.select({ count: sql<number>`count(*)` }).from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.active, true), or(isNull(s.taskRecurrenceRules.endsOn), gte(s.taskRecurrenceRules.endsOn, today))));
      if (Number(count) >= MAX_ACTIVE_RULES) throw new DomainError("Pause outra série antes de estender esta.");
    }
    const areaId = await recurrenceArea(tx, userId, input, rule);
    await tx.update(s.taskRecurrenceRules).set({ title: input.title, description: input.description, areaId, projectId: input.projectId, frequency: input.frequency, interval: input.interval, monthDay: input.monthDay, endsOn: input.endsOn, weekdays: [...new Set(input.weekdays)], version: expectedVersion + 1 })
      .where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.id, id), eq(s.taskRecurrenceRules.version, expectedVersion)));
  });
}

// Called when task lists are opened, after owner authentication. No paid worker
// or cron is required. A rule lock and a permanent occurrence key protect retries.
export async function materializeRecurrences(db: Database, userId: string, now = new Date()) {
  const rules = await db.select().from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.active, true))).orderBy(asc(s.taskRecurrenceRules.id));
  for (const snapshot of rules) {
    const snapshotToday = todayIn(snapshot.timezone, now);
    const snapshotUntil = [shiftDate(snapshotToday, RECURRENCE_WINDOW_DAYS - 1), snapshot.endsOn ?? "2199-12-31", "2199-12-31"].sort()[0];
    if ([snapshotToday, snapshot.startsOn, snapshot.nextGenerationOn].sort().at(-1)! > snapshotUntil) continue;
    const id = snapshot.id;
    await db.transaction(async tx => {
    const [rule] = await tx.select().from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.id, id))).for("update");
    if (!rule?.active) return;
    if (rule.projectId) {
      const [project] = await tx.select().from(s.projects).where(and(eq(s.projects.userId, userId), eq(s.projects.id, rule.projectId)));
      if (!project || project.archivedAt) return;
    }
    if (rule.areaId) {
      const [area] = await tx.select().from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, rule.areaId)));
      if (!area || area.archivedAt) return;
    }
    const today = todayIn(rule.timezone, now);
    const until = [shiftDate(today, RECURRENCE_WINDOW_DAYS - 1), rule.endsOn ?? "2199-12-31", "2199-12-31"].sort()[0];
    const from = [today, rule.startsOn, rule.nextGenerationOn].sort().at(-1)!;
    if (from > until) return;
    const dates = occurrenceDates(rule, from, until);
    const existing = await tx.select({ date: s.tasks.occurrenceDate }).from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.recurrenceRuleId, id), gte(s.tasks.occurrenceDate, from), lte(s.tasks.occurrenceDate, until)));
    const known = new Set(existing.map(task => task.date));
    const fresh = dates.filter(date => !known.has(date)).map(date => ({ id: randomUUID(), userId, recurrenceRuleId: id, occurrenceDate: date, scheduledDate: date, title: rule.title, description: rule.description, areaId: rule.areaId, projectId: rule.projectId, status: "todo" as const }));
    if (fresh.length) {
      await tx.insert(s.tasks).values(fresh);
      await tx.insert(s.taskEvents).values(fresh.map(task => ({ id: randomUUID(), userId, taskId: task.id, kind: "recurrence_created", details: { status: task.status, scheduledDate: task.scheduledDate } })));
    }
    await tx.update(s.taskRecurrenceRules).set({ nextGenerationOn: shiftDate(until, 1) }).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.id, id)));
    });
  }
}
export async function toggleRecurrence(db: Database, userId: string, id: string, expectedVersion: number, active: boolean) {
  await db.transaction(async tx => {
    const [rule] = await tx.select().from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.id, id))).for("update");
    if (!rule || rule.version !== expectedVersion) throw conflict();
    if (active && !rule.active) {
      const [{ count }] = await tx.select({ count: sql<number>`count(*)` }).from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.active, true), or(isNull(s.taskRecurrenceRules.endsOn), gte(s.taskRecurrenceRules.endsOn, todayIn(rule.timezone)))));
      if (Number(count) >= MAX_ACTIVE_RULES) throw new DomainError("Pause outra série antes de retomar esta.");
    }
    await tx.update(s.taskRecurrenceRules).set({ active, version: expectedVersion + 1 }).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.id, id)));
  });
}

export async function changeHabitSchedule(db: Database, userId: string, timezone: string, today: string, input: z.infer<typeof scheduleInput>, weekStartsOn = 1) {
  return db.transaction(tx => changeHabitScheduleInTransaction(tx, userId, timezone, today, input, weekStartsOn));
}
export async function changeHabitScheduleInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, timezone: string, today: string, input: z.infer<typeof scheduleInput>, weekStartsOn = 1) {
  if (input.effectiveFrom <= today) throw new DomainError("A nova regra deve começar amanhã ou depois, preservando os registros anteriores.");
  validateHabitRecording(input);
    const [habit] = await tx.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id), isNull(s.habits.archivedAt))).for("update");
    if (!habit || habit.version !== input.expectedVersion) throw conflict();
    const [latest] = await tx.select().from(s.habitSchedules).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.habitId, input.id))).orderBy(desc(s.habitSchedules.effectiveFrom)).limit(1);
    if (!latest || latest.effectiveFrom > today) throw new DomainError("Já existe uma mudança agendada. Cancele-a antes de agendar outra.");
    await tx.update(s.habitSchedules).set({ effectiveUntil: shiftDate(input.effectiveFrom, -1) }).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.id, latest.id)));
    await tx.insert(s.habitSchedules).values({ id: randomUUID(), userId, habitId: input.id, recordingMode: input.recordingMode ?? null, effectiveFrom: input.effectiveFrom, frequency: input.frequency, weekStartsOn, weekdays: [...new Set(input.weekdays)], target: input.target, unit: input.unit, timezone });
    await tx.update(s.habits).set({ version: habit.version + 1 }).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id)));

}
export async function cancelPendingSchedule(db: Database, userId: string, id: string, expectedVersion: number, today: string) {
  await db.transaction(async tx => {
    const [habit] = await tx.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, id), isNull(s.habits.archivedAt))).for("update");
    if (!habit || habit.version !== expectedVersion) throw conflict();
    const latest = await tx.select().from(s.habitSchedules).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.habitId, id))).orderBy(desc(s.habitSchedules.effectiveFrom)).limit(2);
    if (latest.length < 2 || latest[0].effectiveFrom <= today) throw new DomainError("Não há mudança futura para cancelar.");
    await tx.delete(s.habitSchedules).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.id, latest[0].id)));
    await tx.update(s.habitSchedules).set({ effectiveUntil: null }).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.id, latest[1].id)));
    await tx.update(s.habits).set({ version: habit.version + 1 }).where(and(eq(s.habits.userId, userId), eq(s.habits.id, id)));
  });
}
export async function pauseHabit(db: Database, userId: string, today: string, input: z.infer<typeof pauseInput>) {
  if (input.startsOn < today) throw new DomainError("A pausa deve começar hoje ou depois.");
  await db.transaction(async tx => {
    const [habit] = await tx.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id), isNull(s.habits.archivedAt))).for("update");
    if (!habit || habit.version !== input.expectedVersion) throw conflict();
    const [overlap] = await tx.select().from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.habitId, input.id), lte(s.habitPauses.startsOn, input.endsOn ?? "2199-12-31"), or(isNull(s.habitPauses.endsOn), gte(s.habitPauses.endsOn, input.startsOn))));
    if (overlap) throw new DomainError("Já existe uma pausa nesse intervalo.");
    const [log] = await tx.select({ id: s.habitLogs.id }).from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), eq(s.habitLogs.habitId, input.id), gte(s.habitLogs.date, input.startsOn), lte(s.habitLogs.date, input.endsOn ?? "2199-12-31"))).limit(1);
    if (log) throw new DomainError("Há registros nesse intervalo. Escolha uma data de início posterior.");
    await tx.insert(s.habitPauses).values({ id: randomUUID(), userId, habitId: input.id, startsOn: input.startsOn, endsOn: input.endsOn, reason: input.reason });
    await tx.update(s.habits).set({ version: habit.version + 1 }).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id)));
  });
}
export async function resumeHabit(db: Database, userId: string, id: string, expectedVersion: number, pauseId: string, today: string) {
  await db.transaction(async tx => {
    const [habit] = await tx.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, id), isNull(s.habits.archivedAt))).for("update");
    if (!habit || habit.version !== expectedVersion) throw conflict();
    const [pause] = await tx.select().from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.habitId, id), eq(s.habitPauses.id, pauseId)));
    if (!pause || (pause.endsOn && pause.endsOn < today)) throw new DomainError("Esta pausa já terminou.");
    if (pause.startsOn > today) await tx.delete(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.id, pauseId)));
    else await tx.update(s.habitPauses).set({ endsOn: today }).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.id, pauseId)));
    await tx.update(s.habits).set({ version: habit.version + 1 }).where(and(eq(s.habits.userId, userId), eq(s.habits.id, id)));
  });
}
