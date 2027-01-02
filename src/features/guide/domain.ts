import { z } from "zod";
import { DateTime } from "luxon";
import { civilDate, shiftDate } from "@/features/daily/domain";
import { startOfWeek } from "@/features/planning/domain";
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const guideKinds = ["week", "day", "close"] as const;
export type GuideKind = typeof guideKinds[number];
export type GuideSettings = { enabled: boolean; dayTime: string; closingTime: string; weekDay: number; weekTime: string };
export function guideDefaults(weekStartsOn: number): GuideSettings { return { enabled: true, dayTime: "07:00", closingTime: "20:00", weekDay: (weekStartsOn + 6) % 7, weekTime: "18:00" }; }
export const settingsInput = z.object({ expectedVersion: z.coerce.number().int().nonnegative(), enabled: z.boolean(), dayTime: time, closingTime: time, weekDay: z.coerce.number().int().min(0).max(6), weekTime: time }).refine(value => value.dayTime < value.closingTime, "O encerramento deve ser depois da preparação do dia.");
export const prepareInput = z.object({ kind: z.enum(["day", "week"]), startsOn: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), planVersion: z.coerce.number().int().nonnegative(), notes: z.string().trim().max(20000), priorities: z.array(z.union([z.uuid(), z.literal("")])).max(4), rest: z.boolean(), agendaReviewed: z.literal("yes"), tasksReviewed: z.literal("yes") }).refine(value => value.rest || !!value.notes || value.priorities.some(Boolean), "Escolha uma prioridade, escreva um foco ou indique um período de descanso.");
export const decisionInput = z.object({ kind: z.enum(guideKinds), startsOn: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), operation: z.enum(["snooze", "skip", "resume"]), minutes: z.coerce.number().int().min(15).max(1440).default(60) });
export type Checkpoint = { id: string; kind: GuideKind; startsOn: string; state: "pending" | "confirmed" | "skipped" | "snoozed"; snoozedUntil: Date | null; planId: string | null; rest: boolean; version: number };
export function weeklyDue(startsOn: string, settings: GuideSettings, timezone: string) {
  const day = DateTime.fromISO(startsOn, { zone: timezone });
  return day.minus({ days: ((day.weekday % 7) - settings.weekDay + 7) % 7 }).set({ hour: Number(settings.weekTime.slice(0, 2)), minute: Number(settings.weekTime.slice(3)), second: 0, millisecond: 0 });
}
export function guidePeriods(now: Date, timezone: string, weekStartsOn: number, settings: GuideSettings, existingWeekStart?: string) {
  const local = DateTime.fromJSDate(now, { zone: timezone }), today = local.toISODate()!;
  const currentWeek = existingWeekStart ?? startOfWeek(today, weekStartsOn), nextWeek = shiftDate(currentWeek, 7);
  return { today, week: local >= weeklyDue(nextWeek, settings, timezone) ? nextWeek : currentWeek, dayDue: DateTime.fromISO(`${today}T${settings.dayTime}`, { zone: timezone }), closeDue: DateTime.fromISO(`${today}T${settings.closingTime}`, { zone: timezone }) };
}
export type GuideStage = { key: GuideKind | "execution"; label: string; state: "success" | "warning" | "neutral"; detail: string; href: string; due: boolean; actionable: boolean; deferred: boolean; remindAt: string | null; startsOn: string; version: number };
export type GuideSummary = { enabled: boolean; generatedAt: string; today: string; timezone: string; schedule: GuideSettings; stages: GuideStage[]; next: { title: string; href: string; kind: GuideStage["key"] } | null };
export function resolveGuide(input: { now: Date; timezone: string; settings: GuideSettings; periods: ReturnType<typeof guidePeriods>; steps: Checkpoint[]; dayPlan: { id: string; meaningful: boolean } | null; weekPlan: { id: string; meaningful: boolean } | null; closed: boolean; tomorrowReady?: boolean; plannedCount: number; pendingTasks: number; pendingHabits: number; currentBlock: { id: string; title: string } | null }): GuideSummary {
  const { now, timezone, periods, settings } = input, nowMs = now.getTime();
  function stage(kind: GuideKind, label: string, date: string, dueAt: DateTime, done: boolean): GuideStage {
    const row = input.steps.find(step => step.kind === kind && step.startsOn === date);
    const paused = row?.state === "skipped" || (row?.state === "snoozed" && !!row.snoozedUntil && row.snoozedUntil.getTime() > nowMs);
    const remindAt = row?.state === "snoozed" && row.snoozedUntil ? row.snoozedUntil.toISOString() : dueAt.toISO();
    const due = nowMs >= dueAt.toMillis(), href = `/guide?stage=${kind}&date=${date}`;
    return { key: kind, label, startsOn: date, version: row?.version ?? 0, due, remindAt, deferred: !!paused, actionable: !done && !paused && due, state: done ? "success" : due && !paused ? "warning" : "neutral", detail: done ? "Concluído" : row?.state === "skipped" ? "Pulado neste período" : paused && row?.snoozedUntil ? `Adiado até ${DateTime.fromJSDate(row.snoozedUntil, { zone: timezone }).toFormat("HH:mm")}` : due ? "A preparar" : `Às ${dueAt.toFormat("HH:mm")}`, href };
  }
  function confirmed(kind: "day" | "week", date: string, plan: typeof input.dayPlan) { return input.steps.some(row => row.kind === kind && row.startsOn === date && row.state === "confirmed" && !!plan && row.planId === plan.id && (row.rest || plan.meaningful)); }
  const dayReady = confirmed("day", periods.today, input.dayPlan), weekReady = confirmed("week", periods.week, input.weekPlan);
  const week = stage("week", "Semana", periods.week, weeklyDue(periods.week, settings, timezone), weekReady);
  const day = stage("day", "Dia", periods.today, periods.dayDue, dayReady);
  if (input.closed || nowMs >= periods.closeDue.toMillis()) { day.actionable = false; if (day.state !== "success") { day.state = "neutral"; day.detail = input.closed ? "Dia finalizado" : "Preparação não concluída"; } }
  const close = stage("close", "Encerramento", periods.today, periods.closeDue, input.closed);
  const executionReady = dayReady || day.deferred;
  const pending = input.pendingTasks + input.pendingHabits, executionDone = input.closed || (executionReady && pending === 0 && !input.currentBlock && input.plannedCount > 0);
  const execution: GuideStage = { key: "execution", label: "Em andamento", startsOn: periods.today, version: 0, remindAt: null, due: executionReady, deferred: false, actionable: executionReady && !input.closed && !close.actionable && (pending > 0 || !!input.currentBlock), state: executionDone ? "success" : executionReady && !input.closed && (pending > 0 || !!input.currentBlock) ? "warning" : "neutral", detail: executionDone ? input.closed ? "Dia encerrado" : "Itens previstos concluídos" : pending ? `${pending} itens para acompanhar` : dayReady ? "Dia preparado" : "Após preparar o dia", href: `/guide?stage=execution&date=${periods.today}` };
  const selected = input.closed ? (week.actionable ? week : null) : close.actionable ? close : week.actionable ? week : day.actionable ? day : execution.actionable ? execution : null;
  const titles = { week: "Preparar minha semana", day: "Preparar meu dia", close: "Encerrar meu dia", execution: input.currentBlock ? `Continuar: ${input.currentBlock.title}` : "Acompanhar meu dia" };
  return { enabled: settings.enabled, generatedAt: now.toISOString(), today: periods.today, timezone, schedule: { enabled: settings.enabled, dayTime: settings.dayTime, closingTime: settings.closingTime, weekDay: settings.weekDay, weekTime: settings.weekTime }, stages: [week, day, execution, close], next: selected ? { kind: selected.key, title: titles[selected.key], href: selected.href } : input.closed && !input.tomorrowReady ? { kind: "day", title: "Preparar amanhã", href: `/guide?stage=day&date=${shiftDate(periods.today, 1)}` } : null };
}
