import { randomUUID } from "node:crypto";
import { and, asc, eq, isNull, count, ne, or, desc, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import type { areaInput, areaStateInput } from "./domain";
import { materializeRecurrences } from "@/features/routines/repository";

type Database = MySql2Database<typeof s>;
const conflict = () => new DomainError("As áreas mudaram em outra aba. Recarregue para continuar.");
export async function readAreas(db: Database, userId: string) {
  const [areas, tasks, projects, goals, habits] = await Promise.all([
    db.select().from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder), asc(s.areas.id)),
    db.select({ areaId: s.areas.id, count: count() }).from(s.tasks).leftJoin(s.projects, projectJoin).innerJoin(s.areas, and(eq(s.areas.userId, s.tasks.userId), or(eq(s.tasks.areaId, s.areas.id), eq(s.projects.areaId, s.areas.id)))).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), ne(s.tasks.status, "canceled"))).groupBy(s.areas.id),
    db.select({ areaId: s.projects.areaId, count: count() }).from(s.projects).where(and(eq(s.projects.userId, userId), isNull(s.projects.archivedAt))).groupBy(s.projects.areaId),
    db.select({ areaId: s.goals.areaId, count: count() }).from(s.goals).where(and(eq(s.goals.userId, userId), isNull(s.goals.archivedAt), ne(s.goals.status, "canceled"))).groupBy(s.goals.areaId),
    db.select({ areaId: s.habits.areaId, count: count() }).from(s.habits).where(and(eq(s.habits.userId, userId), isNull(s.habits.archivedAt))).groupBy(s.habits.areaId),
  ]);
  return areas.map(area => ({ ...area, counts: { tasks: tasks.find(row => row.areaId === area.id)?.count ?? 0, projects: projects.find(row => row.areaId === area.id)?.count ?? 0, goals: goals.find(row => row.areaId === area.id)?.count ?? 0, habits: habits.find(row => row.areaId === area.id)?.count ?? 0 } }));
}

export async function saveArea(db: Database, userId: string, input: z.infer<typeof areaInput>) {
  return db.transaction(tx => saveAreaInTransaction(tx, userId, input));
}
export async function saveAreaInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, input: z.infer<typeof areaInput>) {
    // A single owner lock serializes insertions and ordering without gaps or ties.
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const all = await tx.select().from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder), asc(s.areas.id));
    const current = all.find(area => area.id === input.id);
    if (input.id ? !current || current.archivedAt || current.version !== input.expectedVersion : input.expectedVersion !== 0) throw conflict();
    const normalized = input.name.normalize("NFKC").toLocaleLowerCase("pt-BR");
    if (all.some(area => area.id !== input.id && area.name.normalize("NFKC").toLocaleLowerCase("pt-BR") === normalized)) throw new DomainError("Já existe uma área com esse nome. Confira também as arquivadas.");
    const id = current?.id ?? randomUUID();
    const active = all.filter(area => !area.archivedAt && area.id !== id).map(({ id, sortOrder, version }) => ({ id, sortOrder, version }));
    const position = Math.min(input.position - 1, active.length);
    active.splice(position, 0, { id, sortOrder: position, version: current?.version ?? 1 });
    if (!current) await tx.insert(s.areas).values({ id, userId, code: `custom-${id.replaceAll("-", "")}`, name: input.name, description: input.description, sortOrder: position });
    else await tx.update(s.areas).set({ name: input.name, description: input.description, sortOrder: position, version: current.version + 1 }).where(and(eq(s.areas.userId, userId), eq(s.areas.id, id)));
    for (const [sortOrder, area] of active.entries()) if (area.id !== id && area.sortOrder !== sortOrder) await tx.update(s.areas).set({ sortOrder, version: area.version + 1 }).where(and(eq(s.areas.userId, userId), eq(s.areas.id, area.id)));
    return id;

}

export async function changeAreaState(db: Database, userId: string, input: z.infer<typeof areaStateInput>) {
  return db.transaction(tx => changeAreaStateInTransaction(tx, userId, input));
}
export async function changeAreaStateInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, input: z.infer<typeof areaStateInput>) {
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const all = await tx.select().from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder), asc(s.areas.id));
    const current = all.find(area => area.id === input.id);
    if (!current || current.version !== input.expectedVersion || (input.operation === "archive" ? !!current.archivedAt : !current.archivedAt)) throw conflict();
    const active = all.filter(area => !area.archivedAt && area.id !== input.id);
    if (input.operation === "archive" && !active.length) throw new DomainError("Mantenha pelo menos uma área ativa para organizar seus registros.");
    await tx.update(s.areas).set({ archivedAt: input.operation === "archive" ? new Date() : null, sortOrder: active.length, version: current.version + 1 }).where(and(eq(s.areas.userId, userId), eq(s.areas.id, current.id)));
    for (const [sortOrder, area] of active.entries()) if (area.sortOrder !== sortOrder) await tx.update(s.areas).set({ sortOrder, version: area.version + 1 }).where(and(eq(s.areas.userId, userId), eq(s.areas.id, area.id)));

}


export const areaSections = ["projects", "goals", "tasks", "habits"] as const;
export type AreaSection = typeof areaSections[number];
export const AREA_PAGE_SIZE = 20;

// One row per task: the project join cannot duplicate a task, even with both links.
const projectJoin = and(eq(s.projects.userId, s.tasks.userId), eq(s.projects.id, s.tasks.projectId), isNull(s.projects.archivedAt));
const taskArea = (areaId: string) => or(eq(s.tasks.areaId, areaId), eq(s.projects.areaId, areaId));
export async function readAreaWorkspace(db: Database, userId: string, areaId: string, section: AreaSection = "projects", page = 1) {
  const [area] = await db.select().from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, areaId)));
  if (!area) return undefined;
  await materializeRecurrences(db, userId);
  const projectWhere = and(eq(s.projects.userId, userId), eq(s.projects.areaId, areaId), isNull(s.projects.archivedAt));
  const goalWhere = and(eq(s.goals.userId, userId), eq(s.goals.areaId, areaId), isNull(s.goals.archivedAt), ne(s.goals.status, "canceled"));
  const taskWhere = and(eq(s.tasks.userId, userId), taskArea(areaId), isNull(s.tasks.archivedAt), ne(s.tasks.status, "canceled"));
  const habitWhere = and(eq(s.habits.userId, userId), eq(s.habits.areaId, areaId), isNull(s.habits.archivedAt));
  const [projectsCount, goalsCount, tasksCount, habitsCount] = await Promise.all([
    db.select({ total: count() }).from(s.projects).where(projectWhere),
    db.select({ total: count() }).from(s.goals).where(goalWhere),
    db.select({ total: count(), pending: sql<number>`coalesce(sum(${s.tasks.status} <> 'done'), 0)` }).from(s.tasks).leftJoin(s.projects, projectJoin).where(taskWhere),
    db.select({ total: count() }).from(s.habits).where(habitWhere),
  ]);
  const counts = { projects: projectsCount[0].total, goals: goalsCount[0].total, tasks: tasksCount[0].total, habits: habitsCount[0].total };
  const pages = Math.max(1, Math.ceil(counts[section] / AREA_PAGE_SIZE));
  const currentPage = Math.max(1, Math.min(Number.isSafeInteger(page) ? page : 1, pages));
  const offset = (currentPage - 1) * AREA_PAGE_SIZE;
  const projects = section === "projects" ? await db.select().from(s.projects).where(projectWhere).orderBy(desc(s.projects.updatedAt), asc(s.projects.id)).limit(AREA_PAGE_SIZE).offset(offset) : [];
  const goals = section === "goals" ? await db.select().from(s.goals).where(goalWhere).orderBy(desc(s.goals.updatedAt), asc(s.goals.id)).limit(AREA_PAGE_SIZE).offset(offset) : [];
  const tasks = section === "tasks" ? (await db.select({ task: s.tasks }).from(s.tasks).leftJoin(s.projects, projectJoin).where(taskWhere).orderBy(sql`${s.tasks.status} = 'done'`, sql`${s.tasks.scheduledDate} is null`, asc(s.tasks.scheduledDate), asc(s.tasks.id)).limit(AREA_PAGE_SIZE).offset(offset)) : [];
  const habits = section === "habits" ? await db.select().from(s.habits).where(habitWhere).orderBy(asc(s.habits.name), asc(s.habits.id)).limit(AREA_PAGE_SIZE).offset(offset) : [];
  return { area, counts, pendingTasks: Number(tasksCount[0].pending), projects, goals, tasks, habits, page: currentPage, pages };
}
