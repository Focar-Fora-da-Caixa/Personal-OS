import "server-only";
import { and, asc, desc, eq, inArray, isNull, lt, or, type SQL } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import { DateTime } from "luxon";
import { z } from "zod";
import * as s from "@/lib/db/schema";
import { taskTimeRange } from "@/features/daily/task-timing";
import { AgentError, taskQuery } from "./domain";
import { hashSecret } from "./auth";
import type { AgentTask } from "./contracts";
export type AgentDatabase = MySql2Database<typeof s>;
export type AgentReader = Pick<AgentDatabase, "select">;
export const missingTask = () => new AgentError(404, "not_found", "Tarefa não encontrada.");
export async function agentSettings(db: AgentReader, userId: string) {
  const [row] = await db.select({ timezone: s.preferences.timezone, weekStartsOn: s.preferences.weekStartsOn }).from(s.preferences).where(eq(s.preferences.userId, userId));
  return row ?? { timezone: "America/Sao_Paulo", weekStartsOn: 1 };
}
export async function serializeTasks(db: AgentReader, userId: string, rows: typeof s.tasks.$inferSelect[], timezone: string): Promise<AgentTask[]> {
  if (!rows.length) return [];
  const ids = rows.map(row => row.id), areaIds = [...new Set(rows.flatMap(row => row.areaId ? [row.areaId] : []))], projectIds = [...new Set(rows.flatMap(row => row.projectId ? [row.projectId] : []))];
  const areas = areaIds.length ? await db.select({ id: s.areas.id, name: s.areas.name }).from(s.areas).where(and(eq(s.areas.userId, userId), inArray(s.areas.id, areaIds))) : [];
  const projects = projectIds.length ? await db.select({ id: s.projects.id, title: s.projects.title }).from(s.projects).where(and(eq(s.projects.userId, userId), inArray(s.projects.id, projectIds))) : [];
  const links = await db.select({ taskId: s.taskGoals.taskId, id: s.goals.id, title: s.goals.title }).from(s.taskGoals).innerJoin(s.goals, and(eq(s.goals.userId, s.taskGoals.userId), eq(s.goals.id, s.taskGoals.goalId))).where(and(eq(s.taskGoals.userId, userId), inArray(s.taskGoals.taskId, ids)));
  return rows.map(row => {
    let scheduledAt: string | null = null, warning = false;
    if (row.scheduledDate && row.scheduledTime) { try { scheduledAt = taskTimeRange(row.scheduledDate, row, timezone)?.start.toISO() ?? null; } catch { warning = true; } }
    return { id: row.id, title: row.title, notes: row.description ?? "", status: row.status === "done" ? "done" : row.status === "canceled" ? "canceled" : "open", workflow_status: row.status, timezone, scheduled_date: row.scheduledDate, scheduled_time: row.scheduledTime, scheduled_at: scheduledAt, duration_minutes: row.durationMinutes, timing_warning: warning, area: areas.find(area => area.id === row.areaId) ?? null, project: projects.find(project => project.id === row.projectId) ?? null, goals: links.filter(link => link.taskId === row.id).map(({ id, title }) => ({ id, title })), version: row.version, created_at: row.createdAt.toISOString(), updated_at: row.updatedAt.toISOString(), completed_at: row.completedAt?.toISOString() ?? null, archived_at: row.archivedAt?.toISOString() ?? null };
  });
}
export async function readAgentTask(db: AgentReader, userId: string, id: string, timezone: string, includeArchived = false) {
  const [row] = await db.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, id), includeArchived ? undefined : isNull(s.tasks.archivedAt)));
  if (!row) throw missingTask();
  return (await serializeTasks(db, userId, [row], timezone))[0];
}
export async function listAgentTasks(db: AgentReader, userId: string, raw: unknown, timezone: string) {
  const input = taskQuery.parse(raw), fingerprint = hashSecret(JSON.stringify({ status: input.status, due_before: input.due_before ?? null, area_id: input.area_id ?? null }));
  let cursorFilter: SQL | undefined;
  if (input.cursor) {
    try {
      const cursor = z.object({ created: z.string().datetime(), id: z.uuid(), query: z.literal(fingerprint) }).strict().parse(JSON.parse(Buffer.from(input.cursor, "base64url").toString("utf8")));
      const created = new Date(cursor.created); cursorFilter = or(lt(s.tasks.createdAt, created), and(eq(s.tasks.createdAt, created), lt(s.tasks.id, cursor.id)));
    } catch { throw new AgentError(400, "invalid_cursor", "Cursor inválido para estes filtros."); }
  }
  const rows = await db.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), input.status === "open" ? inArray(s.tasks.status, ["inbox", "todo", "in_progress"]) : input.status === "done" ? eq(s.tasks.status, "done") : undefined, input.due_before ? lt(s.tasks.scheduledDate, input.due_before) : undefined, input.area_id ? eq(s.tasks.areaId, input.area_id) : undefined, cursorFilter)).orderBy(desc(s.tasks.createdAt), desc(s.tasks.id)).limit(input.limit + 1);
  const page = rows.slice(0, input.limit), last = page.at(-1);
  return { data: await serializeTasks(db, userId, page, timezone), next_cursor: rows.length > input.limit && last ? Buffer.from(JSON.stringify({ created: last.createdAt.toISOString(), id: last.id, query: fingerprint })).toString("base64url") : null };
}
export function civilDaysBetween(from: string, to: string, timezone: string) { return Math.max(0, Math.floor(DateTime.fromISO(to, { zone: timezone }).diff(DateTime.fromISO(from, { zone: timezone }), "days").days)); }
export const taskDateOrder = [asc(s.tasks.scheduledDate), asc(s.tasks.id)];
