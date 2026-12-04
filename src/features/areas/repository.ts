import { randomUUID } from "node:crypto";
import { and, asc, eq, isNull, count, ne } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import type { areaInput, areaStateInput } from "./domain";

type Database = MySql2Database<typeof s>;
const conflict = () => new DomainError("As áreas mudaram em outra aba. Recarregue para continuar.");
export async function readAreas(db: Database, userId: string) {
  const [areas, tasks, projects, goals, habits] = await Promise.all([
    db.select().from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder), asc(s.areas.id)),
    db.select({ areaId: s.tasks.areaId, count: count() }).from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), ne(s.tasks.status, "canceled"))).groupBy(s.tasks.areaId),
    db.select({ areaId: s.projects.areaId, count: count() }).from(s.projects).where(and(eq(s.projects.userId, userId), isNull(s.projects.archivedAt))).groupBy(s.projects.areaId),
    db.select({ areaId: s.goals.areaId, count: count() }).from(s.goals).where(and(eq(s.goals.userId, userId), isNull(s.goals.archivedAt), ne(s.goals.status, "canceled"))).groupBy(s.goals.areaId),
    db.select({ areaId: s.habits.areaId, count: count() }).from(s.habits).where(and(eq(s.habits.userId, userId), isNull(s.habits.archivedAt))).groupBy(s.habits.areaId),
  ]);
  return areas.map(area => ({ ...area, counts: { tasks: tasks.find(row => row.areaId === area.id)?.count ?? 0, projects: projects.find(row => row.areaId === area.id)?.count ?? 0, goals: goals.find(row => row.areaId === area.id)?.count ?? 0, habits: habits.find(row => row.areaId === area.id)?.count ?? 0 } }));
}

export async function saveArea(db: Database, userId: string, input: z.infer<typeof areaInput>) {
  return db.transaction(async tx => {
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
  });
}

export async function changeAreaState(db: Database, userId: string, input: z.infer<typeof areaStateInput>) {
  await db.transaction(async tx => {
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const all = await tx.select().from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder), asc(s.areas.id));
    const current = all.find(area => area.id === input.id);
    if (!current || current.version !== input.expectedVersion || (input.operation === "archive" ? !!current.archivedAt : !current.archivedAt)) throw conflict();
    const active = all.filter(area => !area.archivedAt && area.id !== input.id);
    if (input.operation === "archive" && !active.length) throw new DomainError("Mantenha pelo menos uma área ativa para organizar seus registros.");
    await tx.update(s.areas).set({ archivedAt: input.operation === "archive" ? new Date() : null, sortOrder: active.length, version: current.version + 1 }).where(and(eq(s.areas.userId, userId), eq(s.areas.id, current.id)));
    for (const [sortOrder, area] of active.entries()) if (area.sortOrder !== sortOrder) await tx.update(s.areas).set({ sortOrder, version: area.version + 1 }).where(and(eq(s.areas.userId, userId), eq(s.areas.id, area.id)));
  });
}
