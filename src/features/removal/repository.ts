import { pruneFlowReferences } from "@/features/day-flow/repository";
import { createHash } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { audit } from "@/features/finance/repository";
import { DomainError } from "@/lib/domain-error";
import type { RemovalKind, removalInput } from "./domain";
import type { z } from "zod";

type Database = MySql2Database<typeof s>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const tables = { "guide-step": s.guideSteps, "identity-trait": s.identityTraits, "day-flow-template": s.dayFlowTemplates, "day-flow": s.dayFlows, "drive-shortcut": s.driveShortcuts, "drive-group": s.driveGroups, skill: s.skills, "study-session": s.studySessions, "skill-resource": s.skillResources, journal: s.journalEntries, task: s.tasks, project: s.projects, goal: s.goals, habit: s.habits, "task-rule": s.taskRecurrenceRules, review: s.reviews, area: s.areas, "daily-plan": s.dailyPlans, "weekly-plan": s.weeklyPlans, account: s.financeAccounts, category: s.financeCategories, entry: s.financeTransactions, budget: s.financeBudgets, "finance-rule": s.financeRecurrenceRules, "plan-line": s.financePlanLines, "habit-log": s.habitLogs, "habit-pause": s.habitPauses };
const changed = () => new DomainError("O registro mudou ou não está mais disponível. Recarregue antes de remover.");
type Row = { id: string; [key: string]: unknown };
function digest(value: unknown) { return createHash("sha256").update(JSON.stringify(value)).digest("hex"); }

// Child values are included in the confirmation token: a newly edited month or
// transfer leg must never be deleted using an older confirmation screen.
async function confirmationToken(db: Database | Tx, userId: string, kind: RemovalKind, row: Row) {
  if (kind === "drive-group") {
    const children = await db.select().from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.groupId, row.id))).orderBy(asc(s.driveShortcuts.id));
    return digest([row, children]);
  }
  if (kind === "drive-shortcut") {
    const projects = await db.select().from(s.driveProjects).where(and(eq(s.driveProjects.userId, userId), eq(s.driveProjects.shortcutId, row.id))).orderBy(asc(s.driveProjects.projectId));
    const skills = await db.select().from(s.driveSkills).where(and(eq(s.driveSkills.userId, userId), eq(s.driveSkills.shortcutId, row.id))).orderBy(asc(s.driveSkills.skillId));
    return digest([row, projects, skills]);
  }
  if (kind === "skill") {
    const children = [];
    for (const table of [s.studySessions, s.skillResources]) children.push(await db.select().from(table).where(and(eq(table.userId, userId), eq(table.skillId, row.id))).orderBy(asc(table.id)));
    children.push(await db.select().from(s.skillGoals).where(and(eq(s.skillGoals.userId, userId), eq(s.skillGoals.skillId, row.id))).orderBy(asc(s.skillGoals.goalId)));
    children.push(await db.select().from(s.skillHabits).where(and(eq(s.skillHabits.userId, userId), eq(s.skillHabits.skillId, row.id))).orderBy(asc(s.skillHabits.habitId)));
    children.push(await db.select().from(s.skillProjects).where(and(eq(s.skillProjects.userId, userId), eq(s.skillProjects.skillId, row.id))).orderBy(asc(s.skillProjects.projectId)));
    return digest([row, children]);
  }
  if (kind === "plan-line") {
    const values = await db.select().from(s.financePlanValues).where(and(eq(s.financePlanValues.userId, userId), eq(s.financePlanValues.lineId, row.id))).orderBy(asc(s.financePlanValues.id));
    return digest([row, values]);
  }
  if (kind === "entry" && typeof row.transferId === "string") {
    const legs = await db.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.transferId, row.transferId))).orderBy(asc(s.financeTransactions.id));
    return digest([row, legs]);
  }
  return digest(row);
}
export async function listRemovableRecords(db: Database, userId: string, kind: RemovalKind, page = 1, id?: string, pageSize = 50) {
  const table = tables[kind];
  const size = Math.max(1, Math.min(50, pageSize));
  const rows: Row[] = await db.select().from(table).where(and(eq(table.userId, userId), id ? eq(table.id, id) : undefined)).orderBy(asc(table.id)).limit(size + 1).offset((page - 1) * size);
  const names = new Map<string, string>();
  if (kind === "habit-log" || kind === "habit-pause") {
    const ids = rows.map(row => String(row.habitId));
    if (ids.length) for (const habit of await db.select({ id: s.habits.id, name: s.habits.name }).from(s.habits).where(and(eq(s.habits.userId, userId), inArray(s.habits.id, ids)))) names.set(habit.id, habit.name);
  }
  if (kind === "budget") {
    const ids = rows.map(row => String(row.categoryId));
    if (ids.length) for (const category of await db.select({ id: s.financeCategories.id, name: s.financeCategories.name }).from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), inArray(s.financeCategories.id, ids)))) names.set(category.id, category.name);
  }
  const items = await Promise.all(rows.slice(0, size).map(async row => ({
    id: row.id,
    title: kind === "guide-step" ? `${row.kind === "week" ? "Semana" : row.kind === "day" ? "Dia" : "Encerramento"} · ${row.startsOn}` : kind === "journal" ? String(row.title || `Registro · ${row.date}`) : names.get(String(row.habitId ?? row.categoryId)) ?? String(row.title ?? row.name ?? row.label ?? row.description ?? row.date ?? row.startsOn ?? row.month ?? "Registro"),
    detail: [row.date, row.month, row.startsOn, row.archivedAt ? "Arquivado" : null, row.status, row.state].filter(Boolean).map(String).join(" · "),
    token: await confirmationToken(db, userId, kind, row),
  })));
  return { items, hasMore: rows.length > size };
}

export async function removeRecord(db: Database, userId: string, input: z.infer<typeof removalInput>) {
  const { kind, id, token } = input, table = tables[kind];
  try {
    await db.transaction(async tx => {
      // Same owner lock as finance/import writes; parent row locks serialize
      // edits and recurring generation. Every query is scoped to the session.
      const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
      if (!owner) throw changed();
      const [row]: Row[] = await tx.select().from(table).where(and(eq(table.userId, userId), eq(table.id, id))).for("update");
      if (!row || await confirmationToken(tx, userId, kind, row) !== token) throw changed();
      // Explicit cascades are kept in one transaction; unrelated records survive.
      if (kind === "task" || kind === "habit" || kind === "project" || kind === "area") await pruneFlowReferences(tx, userId, kind, id);
      if (kind === "daily-plan" || kind === "weekly-plan") await tx.update(s.guideSteps).set({ state: "pending", planId: null, rest: false, snoozedUntil: null, version: sql`${s.guideSteps.version} + 1` }).where(and(eq(s.guideSteps.userId, userId), eq(s.guideSteps.planId, id)));
      switch (kind) {
        case "drive-group":
          await tx.update(s.driveShortcuts).set({ groupId: null, version: sql`${s.driveShortcuts.version} + 1` }).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.groupId, id)));
          break;
        case "skill":
          await tx.delete(s.driveSkills).where(and(eq(s.driveSkills.userId, userId), eq(s.driveSkills.skillId, id)));
          break;
        case "task":
          await tx.delete(s.dailyPriorities).where(and(eq(s.dailyPriorities.userId, userId), eq(s.dailyPriorities.taskId, id)));
          await tx.delete(s.weeklyPriorities).where(and(eq(s.weeklyPriorities.userId, userId), eq(s.weeklyPriorities.taskId, id)));
          await tx.delete(s.taskGoals).where(and(eq(s.taskGoals.userId, userId), eq(s.taskGoals.taskId, id)));
          await tx.delete(s.taskEvents).where(and(eq(s.taskEvents.userId, userId), eq(s.taskEvents.taskId, id)));
          break;
        case "project":
          await tx.delete(s.driveProjects).where(and(eq(s.driveProjects.userId, userId), eq(s.driveProjects.projectId, id)));
          await tx.delete(s.skillProjects).where(and(eq(s.skillProjects.userId, userId), eq(s.skillProjects.projectId, id)));
          await tx.delete(s.journalProjects).where(and(eq(s.journalProjects.userId, userId), eq(s.journalProjects.projectId, id)));
          await tx.update(s.tasks).set({ projectId: null, version: sql`${s.tasks.version} + 1` }).where(and(eq(s.tasks.userId, userId), eq(s.tasks.projectId, id)));
          await tx.update(s.taskRecurrenceRules).set({ projectId: null, version: sql`${s.taskRecurrenceRules.version} + 1` }).where(and(eq(s.taskRecurrenceRules.userId, userId), eq(s.taskRecurrenceRules.projectId, id)));
          await tx.delete(s.projectGoals).where(and(eq(s.projectGoals.userId, userId), eq(s.projectGoals.projectId, id)));
          break;
        case "goal":
          await tx.delete(s.goalProgressEvents).where(and(eq(s.goalProgressEvents.userId,userId),eq(s.goalProgressEvents.goalId,id)));
          await tx.delete(s.skillGoals).where(and(eq(s.skillGoals.userId, userId), eq(s.skillGoals.goalId, id)));
          await tx.delete(s.journalGoals).where(and(eq(s.journalGoals.userId, userId), eq(s.journalGoals.goalId, id)));
          await tx.delete(s.taskGoals).where(and(eq(s.taskGoals.userId, userId), eq(s.taskGoals.goalId, id)));
          await tx.delete(s.projectGoals).where(and(eq(s.projectGoals.userId, userId), eq(s.projectGoals.goalId, id)));
          await tx.delete(s.habitGoals).where(and(eq(s.habitGoals.userId, userId), eq(s.habitGoals.goalId, id)));
          break;
        case "habit":
          await tx.delete(s.skillHabits).where(and(eq(s.skillHabits.userId, userId), eq(s.skillHabits.habitId, id)));
          await tx.delete(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), eq(s.habitLogs.habitId, id)));
          await tx.delete(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), eq(s.habitPauses.habitId, id)));
          await tx.delete(s.habitGoals).where(and(eq(s.habitGoals.userId, userId), eq(s.habitGoals.habitId, id)));
          await tx.delete(s.habitSchedules).where(and(eq(s.habitSchedules.userId, userId), eq(s.habitSchedules.habitId, id)));
          break;
        case "task-rule":
          await tx.update(s.tasks).set({ recurrenceRuleId: null, occurrenceDate: null, version: sql`${s.tasks.version} + 1` }).where(and(eq(s.tasks.userId, userId), eq(s.tasks.recurrenceRuleId, id)));
          break;
        case "review":
          await tx.delete(s.journalReviews).where(and(eq(s.journalReviews.userId, userId), eq(s.journalReviews.reviewId, id)));
          await tx.delete(s.reviewEvents).where(and(eq(s.reviewEvents.userId, userId), eq(s.reviewEvents.reviewId, id)));
          break;
        case "daily-plan":
          await tx.delete(s.dailyPriorities).where(and(eq(s.dailyPriorities.userId, userId), eq(s.dailyPriorities.planId, id)));
          break;
        case "weekly-plan":
          await tx.delete(s.weeklyPriorities).where(and(eq(s.weeklyPriorities.userId, userId), eq(s.weeklyPriorities.planId, id)));
          await tx.update(s.reviews).set({ weeklyPlanId: null, version: sql`${s.reviews.version} + 1` }).where(and(eq(s.reviews.userId, userId), eq(s.reviews.weeklyPlanId, id)));
          break;
        case "area": {
          const areas = await tx.select().from(s.areas).where(eq(s.areas.userId, userId)).for("update");
          if (!row.archivedAt && !areas.some(a => a.id !== id && !a.archivedAt)) throw new DomainError("Crie outra área ativa antes de remover esta.");
          break;
        }
        case "finance-rule": {
          const entries = await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.recurrenceRuleId, id))).for("update");
          for (const entry of entries) {
            const next = { ...entry, recurrenceRuleId: null, recurrenceDate: null, version: entry.version + 1 };
            await tx.update(s.financeTransactions).set({ recurrenceRuleId: null, recurrenceDate: null, version: next.version }).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, entry.id)));
            await audit(tx, userId, next, "updated");
          }
          break;
        }
        case "entry": {
          const legs = typeof row.transferId === "string" ? await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.transferId, row.transferId))).for("update") : [row];
          if (row.transferId && legs.length !== 2) throw changed();
          const ids = legs.map(leg => leg.id);
          await tx.delete(s.financeEvents).where(and(eq(s.financeEvents.userId, userId), inArray(s.financeEvents.transactionId, ids)));
          await tx.delete(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), inArray(s.financeTransactions.id, ids)));
          if (typeof row.transferId === "string") await tx.delete(s.financeTransfers).where(and(eq(s.financeTransfers.userId, userId), eq(s.financeTransfers.id, row.transferId)));
          return;
        }
        case "plan-line":
          await tx.delete(s.financePlanValues).where(and(eq(s.financePlanValues.userId, userId), eq(s.financePlanValues.lineId, id)));
          break;
      }
      await tx.delete(table).where(and(eq(table.userId, userId), eq(table.id, id)));
    }, { isolationLevel: "read committed" });
  } catch (error) {
    // Drizzle wraps mysql errors; only constraint violations become dependency
    // messages. Everything else follows the standard action error handling.
    const cause = error && typeof error === "object" && "cause" in error ? error.cause : error;
    if (cause && typeof cause === "object" && "code" in cause && cause.code === "ER_ROW_IS_REFERENCED_2") throw new DomainError("Há registros vinculados, inclusive arquivados. Mova ou remova esses vínculos antes de excluir; você também pode arquivar este item.");
    throw error;
  }
}
