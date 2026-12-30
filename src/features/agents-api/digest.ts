import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, ne, sql } from "drizzle-orm";
import { DateTime } from "luxon";
import * as s from "@/lib/db/schema";
import { readGuide } from "@/features/guide/repository";
import { listHabitDays, readPlan } from "@/features/daily/repository";
import { serializeTasks, civilDaysBetween, taskDateOrder, type AgentReader } from "./tasks";
export async function readToday(db: AgentReader, userId: string, timezone: string, weekStartsOn: number, now = new Date()) {
  const local = DateTime.fromJSDate(now, { zone: timezone }), today = local.toISODate()!, recent = local.minus({ days: 7 }).startOf("day").toJSDate();
  const active = and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), inArray(s.tasks.status, ["inbox", "todo", "in_progress"]));
  const overdueRows = await db.select().from(s.tasks).where(and(active, lt(s.tasks.scheduledDate, today))).orderBy(...taskDateOrder).limit(10);
  const todayRows = await db.select().from(s.tasks).where(and(active, eq(s.tasks.scheduledDate, today))).orderBy(asc(s.tasks.scheduledTime), asc(s.tasks.id)).limit(10);
  const wins = await db.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), eq(s.tasks.status, "done"), gte(s.tasks.completedAt, recent), lte(s.tasks.completedAt, now))).orderBy(desc(s.tasks.completedAt), desc(s.tasks.id)).limit(10);
  const [overdue, dueToday, recentWins, guide, habits, plan, [ungenerated]] = await Promise.all([
    serializeTasks(db, userId, overdueRows, timezone), serializeTasks(db, userId, todayRows, timezone), serializeTasks(db, userId, wins, timezone),
    readGuide(db, userId, timezone, weekStartsOn, now), listHabitDays(db, userId, today), readPlan(db, userId, today),
    db.select({ count: sql<number>`COUNT(*)` }).from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.active, true), lte(s.taskRecurrenceRules.nextGenerationOn, today))),
  ]);
  const priorityIds = plan.priorities.map(row => row.taskId), priorityRows = priorityIds.length ? await db.select().from(s.tasks).where(and(active, eq(s.tasks.scheduledDate, today), inArray(s.tasks.id, priorityIds))) : [];
  const priorityTasks = await serializeTasks(db, userId, priorityRows, timezone);
  const summary = ({ notes, ...task }: Awaited<ReturnType<typeof serializeTasks>>[number]) => ({ ...task, has_notes: !!notes });
  const nextActions = priorityIds.flatMap(id => { const task = priorityTasks.find(item => item.id === id); return task ? [{ suggested_task: summary(task), why: "Prioridade escolhida no planejamento de hoje." }] : []; });
  if (!nextActions.length && (overdue[0] || dueToday[0])) nextActions.push({ suggested_task: summary(overdue[0] ?? dueToday[0]), why: overdue[0] ? "Tarefa prevista para uma data anterior e ainda em aberto." : "Tarefa prevista para hoje e ainda em aberto." });
  const goalRows = await db.select({ id: s.goals.id, title: s.goals.title, createdAt: s.goals.createdAt, last: sql<Date | string | null>`MAX(${s.goalProgressEvents.occurredAt})` }).from(s.goals).leftJoin(s.goalProgressEvents, and(eq(s.goalProgressEvents.userId, s.goals.userId), eq(s.goalProgressEvents.goalId, s.goals.id))).where(and(eq(s.goals.userId, userId), isNull(s.goals.archivedAt), eq(s.goals.status, "active"), ne(s.goals.measurementType, "manual"))).groupBy(s.goals.id, s.goals.title, s.goals.createdAt).orderBy(sql`COALESCE(MAX(${s.goalProgressEvents.occurredAt}), ${s.goals.createdAt})`).limit(10);
  const staleGoals = goalRows.flatMap(goal => { const value = goal.last instanceof Date ? goal.last : goal.last ? new Date(goal.last.replace(" ", "T") + (/(Z|[+-]\d{2}:\d{2})$/.test(goal.last) ? "" : "Z")) : goal.createdAt; const date = DateTime.fromJSDate(value, { zone: timezone }).toISODate(); const days = date ? civilDaysBetween(date, today, timezone) : 0; return days >= 14 ? [{ id: goal.id, title: goal.title, days_without_measurement_update: days, why: `Sem atualização de medida há ${days} dias; isso não comprova falta de execução.` }] : []; });
  return { date: today, timezone, generated_at: now.toISOString(), date_semantics: "scheduled_date_not_a_separate_deadline", guide, overdue: overdue.map(task => ({ ...summary(task), days_overdue: civilDaysBetween(task.scheduled_date!, today, timezone) })), due_today: dueToday.map(summary), next_actions: nextActions.slice(0, 10), habits_pending_today: habits.filter(row => !row.period.completed).slice(0, 10).map(row => ({ id: row.habit.id, name: row.habit.name, target: row.schedule.target, total: row.period.total, unit: row.schedule.unit, period: { starts_on: row.period.startsOn, ends_on: row.period.endsOn }, streak: null, why: "Alvo do período ainda não atingido; registre somente o que executou." })), stale_goals: staleGoals, recent_wins: recentWins.map(summary), coverage: { max_items_per_list: 10, lists_may_be_truncated: true, habits_streak: "not_exposed_in_phase_1", ungenerated_recurring_rules: Number(ungenerated.count), recurrence_generation: "read_only; open Pepu to materialize pending occurrences", external_calendars: "not_included_in_phase_1" } };
}
