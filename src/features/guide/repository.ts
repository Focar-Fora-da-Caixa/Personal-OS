import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { listHabitDays, readPlan, writePlan } from "@/features/daily/repository";
import { readWeek, writeWeek } from "@/features/planning/repository";
import { civilDate, shiftDate } from "@/features/daily/domain";
import { guideDefaults, guidePeriods, resolveGuide, settingsInput, prepareInput, decisionInput, type GuideKind, type GuideSummary } from "./domain";
type Database = MySql2Database<typeof s>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const conflict = () => new DomainError("Este planejamento mudou em outra aba. Recarregue antes de continuar; seu rascunho foi preservado.");
export async function readGuideSettings(db: Pick<Database, "select">, userId: string, weekStartsOn: number) {
  const [saved] = await db.select().from(s.guidePreferences).where(eq(s.guidePreferences.userId, userId));
  return { saved, settings: saved ?? guideDefaults(weekStartsOn) };
}
export async function readGuide(db: Pick<Database, "select">, userId: string, timezone: string, weekStartsOn: number, now = new Date(), force = false): Promise<GuideSummary> {
  const { settings } = await readGuideSettings(db, userId, weekStartsOn);
  const preliminary = guidePeriods(now, timezone, weekStartsOn, settings);
  if (!settings.enabled && !force) return { enabled: false, generatedAt: now.toISOString(), today: preliminary.today, timezone, schedule: { enabled: settings.enabled, dayTime: settings.dayTime, closingTime: settings.closingTime, weekDay: settings.weekDay, weekTime: settings.weekTime }, stages: [], next: null };
  const currentWeek = await readWeek(db, userId, preliminary.today, weekStartsOn);
  const periods = guidePeriods(now, timezone, weekStartsOn, settings, currentWeek.startsOn);
  const week = periods.week === currentWeek.startsOn ? currentWeek : await readWeek(db, userId, periods.week, weekStartsOn);
  periods.week = week.startsOn;
  const [day, steps, habits, [totals], [closure], [flow]] = await Promise.all([
    readPlan(db, userId, periods.today),
    db.select().from(s.guideSteps).where(and(eq(s.guideSteps.userId, userId), inArray(s.guideSteps.startsOn, [periods.today, shiftDate(periods.today, 1), periods.week]))),
    listHabitDays(db, userId, periods.today),
    db.select({ total: sql<number>`COALESCE(SUM(${s.tasks.scheduledDate} = ${periods.today}), 0)`, pending: sql<number>`COALESCE(SUM(${s.tasks.status} NOT IN ('done','canceled')), 0)` }).from(s.tasks).where(and(eq(s.tasks.userId, userId), lte(s.tasks.scheduledDate, periods.today), or(eq(s.tasks.scheduledDate, periods.today), ne(s.tasks.status, "done")), ne(s.tasks.status, "canceled"), isNull(s.tasks.archivedAt))),
    db.select({ state: s.reviews.state }).from(s.reviews).where(and(eq(s.reviews.userId, userId), eq(s.reviews.type, "daily"), eq(s.reviews.startsOn, periods.today))).limit(1),
    db.select({ blocks: s.dayFlows.blocks }).from(s.dayFlows).where(and(eq(s.dayFlows.userId, userId), eq(s.dayFlows.date, periods.today))).limit(1),
  ]);
  const tomorrow = closure?.state === "completed" ? await readPlan(db, userId, shiftDate(periods.today, 1)) : null;
  const tomorrowReady = !!tomorrow?.plan && steps.some(row => row.kind === "day" && row.startsOn === shiftDate(periods.today, 1) && row.state === "confirmed" && row.planId === tomorrow.plan!.id && (row.rest || !!tomorrow.plan!.notes?.trim() || !!tomorrow.priorities.length));
  return resolveGuide({ now, timezone, settings, periods, steps, dayPlan: day.plan ? { id: day.plan.id, meaningful: !!day.plan.notes?.trim() || !!day.priorities.length } : null, weekPlan: week.plan ? { id: week.plan.id, meaningful: !!week.plan.notes?.trim() || !!week.priorities.length } : null, closed: closure?.state === "completed", tomorrowReady, plannedCount: Number(totals.total) + habits.length, pendingTasks: Number(totals.pending), pendingHabits: habits.filter(row => !row.period.completed).length, currentBlock: flow?.blocks.find(block => block.state === "todo") ?? null });
}
async function lockOwner(tx: Tx, userId: string) {
  const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  if (!owner) throw new DomainError("Entre novamente para continuar.");
}
async function checkpoint(tx: Tx, userId: string, kind: GuideKind, startsOn: string, expectedVersion: number) {
  const [current] = await tx.select().from(s.guideSteps).where(and(eq(s.guideSteps.userId, userId), eq(s.guideSteps.kind, kind), eq(s.guideSteps.startsOn, startsOn))).for("update");
  if ((current?.version ?? 0) !== expectedVersion) throw conflict();
  return current;
}
export async function saveGuideSettings(db: Database, userId: string, raw: z.input<typeof settingsInput>) {
  const input = settingsInput.parse(raw);
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [current] = await tx.select().from(s.guidePreferences).where(eq(s.guidePreferences.userId, userId)).for("update");
    if ((current?.version ?? 0) !== input.expectedVersion) throw conflict();
    const { expectedVersion, ...values } = input;
    if (current) await tx.update(s.guidePreferences).set({ ...values, version: current.version + 1 }).where(eq(s.guidePreferences.userId, userId));
    else await tx.insert(s.guidePreferences).values({ id: randomUUID(), userId, ...values, version: expectedVersion + 1 });
  });
}
export async function preparePeriod(db: Database, userId: string, timezone: string, weekStartsOn: number, today: string, raw: z.input<typeof prepareInput>) {
  return db.transaction(tx => preparePeriodInTransaction(tx, userId, timezone, weekStartsOn, today, raw));
}
export async function preparePeriodInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, timezone: string, weekStartsOn: number, today: string, raw: z.input<typeof prepareInput>) {
  const input = prepareInput.parse(raw);
  if (input.kind === "day" && (input.startsOn < today || input.startsOn > shiftDate(today, 1))) throw new DomainError("Prepare hoje ou amanhã. Os dias passados continuam disponíveis no planejamento.");
    await lockOwner(tx, userId);
    const row = await checkpoint(tx, userId, input.kind, input.startsOn, input.expectedVersion);
    let plan: { id: string; version: number };
    if (input.kind === "day") {
      if (input.priorities.length > 4) throw new DomainError("Escolha até quatro prioridades para o dia.");
      const [main = "", secondary1 = "", secondary2 = "", secondary3 = ""] = input.priorities;
      plan = await writePlan(tx, userId, timezone, { date: input.startsOn, expectedVersion: input.planVersion, notes: input.notes, main, secondary1, secondary2, secondary3 });
    } else {
      const week = await readWeek(tx, userId, today, weekStartsOn);
      const next = await readWeek(tx, userId, shiftDate(week.endsOn, 1), weekStartsOn);
      if (![week.startsOn, next.startsOn].includes(input.startsOn) || input.priorities.length > 3) throw new DomainError("Prepare a semana atual ou a próxima.");
      const [first = "", second = "", third = ""] = input.priorities;
      plan = await writeWeek(tx, userId, weekStartsOn, { startsOn: input.startsOn, expectedVersion: input.planVersion, notes: input.notes, first, second, third });
    }
    const patch = { state: "confirmed" as const, planId: plan.id, rest: input.rest, snoozedUntil: null, version: (row?.version ?? 0) + 1 };
    if (row) await tx.update(s.guideSteps).set(patch).where(and(eq(s.guideSteps.userId, userId), eq(s.guideSteps.id, row.id)));
    else await tx.insert(s.guideSteps).values({ id: randomUUID(), userId, kind: input.kind, startsOn: input.startsOn, ...patch });
}
export async function decideGuide(db: Database, userId: string, timezone: string, weekStartsOn: number, raw: z.input<typeof decisionInput>, now = new Date()) {
  return db.transaction(tx => decideGuideInTransaction(tx, userId, timezone, weekStartsOn, raw, now));
}
export async function decideGuideInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, timezone: string, weekStartsOn: number, raw: z.input<typeof decisionInput>, now = new Date()) {
  const input = decisionInput.parse(raw), today = guidePeriods(now, timezone, weekStartsOn, guideDefaults(weekStartsOn)).today;
  civilDate.parse(input.startsOn);
    await lockOwner(tx, userId);
    const week = await readWeek(tx, userId, today, weekStartsOn), next = await readWeek(tx, userId, shiftDate(week.endsOn, 1), weekStartsOn);
    if (input.kind === "week" ? ![week.startsOn, next.startsOn].includes(input.startsOn) : input.startsOn !== today) throw new DomainError("Escolha uma etapa do período atual.");
    const row = await checkpoint(tx, userId, input.kind, input.startsOn, input.expectedVersion);
    if (input.operation === "resume") {
      if (row) await tx.update(s.guideSteps).set({ state: "pending", snoozedUntil: null, planId: null, rest: false, version: row.version + 1 }).where(and(eq(s.guideSteps.userId, userId), eq(s.guideSteps.id, row.id)));
      return;
    }
    if (row?.state === "confirmed") throw new DomainError("Esta preparação já foi concluída. Você pode editar o planejamento.");
    const patch = { state: input.operation === "skip" ? "skipped" as const : "snoozed" as const, snoozedUntil: input.operation === "snooze" ? new Date(now.getTime() + input.minutes * 60000) : null, planId: null, rest: false, version: (row?.version ?? 0) + 1 };
    if (row) await tx.update(s.guideSteps).set(patch).where(and(eq(s.guideSteps.userId, userId), eq(s.guideSteps.id, row.id)));
    else await tx.insert(s.guideSteps).values({ id: randomUUID(), userId, kind: input.kind, startsOn: input.startsOn, ...patch });
}
