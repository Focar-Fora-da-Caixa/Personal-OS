import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { driveFilters, groupInput, shortcutInput } from "./domain";

export type Database = MySql2Database<typeof s>;
export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export const driveConflict = () => new DomainError("Este atalho ou a conexão mudou. Recarregue para continuar.");
export async function lockDriveOwner(tx: Tx, userId: string) {
  const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  if (!owner) throw driveConflict();
}
export async function listDrive(db: Database, userId: string, raw: unknown = {}) {
  const filters = driveFilters.parse(raw);
  return db.select().from(s.driveShortcuts).where(and(
    eq(s.driveShortcuts.userId, userId),
    filters.view === "favorites" ? eq(s.driveShortcuts.favorite, true) : filters.view === "recent" ? isNotNull(s.driveShortcuts.lastOpenedAt) : undefined,
    filters.group ? eq(s.driveShortcuts.groupId, filters.group) : undefined,
    filters.q ? sql`LOCATE(${filters.q.toLocaleLowerCase("pt-BR")}, LOWER(CONCAT_WS(' ', ${s.driveShortcuts.label}, ${s.driveShortcuts.originalName}))) > 0` : undefined,
  )).orderBy(...(filters.view === "recent" ? [desc(s.driveShortcuts.lastOpenedAt)] : [asc(s.driveShortcuts.sortOrder)]), asc(s.driveShortcuts.id)).limit(31).offset((filters.page - 1) * 30);
}
export function listDriveGroups(db: Database, userId: string) { return db.select().from(s.driveGroups).where(eq(s.driveGroups.userId, userId)).orderBy(asc(s.driveGroups.sortOrder), asc(s.driveGroups.name), asc(s.driveGroups.id)); }
export async function readDriveShortcut(db: Database, userId: string, id: string) {
  const [shortcut] = await db.select().from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, id)));
  if (!shortcut) return undefined;
  const [projects, skills] = await Promise.all([
    db.select({ id: s.driveProjects.projectId }).from(s.driveProjects).where(and(eq(s.driveProjects.userId, userId), eq(s.driveProjects.shortcutId, id))),
    db.select({ id: s.driveSkills.skillId }).from(s.driveSkills).where(and(eq(s.driveSkills.userId, userId), eq(s.driveSkills.shortcutId, id))),
  ]);
  return { shortcut, projectIds: projects.map(row => row.id), skillIds: skills.map(row => row.id) };
}
export async function driveOptions(db: Database, userId: string) {
  const [groups, projects, skills] = await Promise.all([
    listDriveGroups(db, userId),
    db.select({ id: s.projects.id, label: s.projects.title, archivedAt: s.projects.archivedAt }).from(s.projects).where(eq(s.projects.userId, userId)).orderBy(asc(s.projects.title)),
    db.select({ id: s.skills.id, label: s.skills.name, archivedAt: s.skills.archivedAt }).from(s.skills).where(eq(s.skills.userId, userId)).orderBy(asc(s.skills.name)),
  ]); return { groups, projects, skills };
}
export async function saveDriveShortcut(db: Database, userId: string, raw: unknown) {
  const input = shortcutInput.parse(raw);
  await db.transaction(async tx => {
    await lockDriveOwner(tx, userId);
    const [current] = await tx.select().from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, input.id))).for("update");
    if (!current || current.version !== input.expectedVersion) throw driveConflict();
    if (input.groupId && !(await tx.select({ id: s.driveGroups.id }).from(s.driveGroups).where(and(eq(s.driveGroups.userId, userId), eq(s.driveGroups.id, input.groupId)))).length) throw new DomainError("Escolha um grupo da sua conta.");
    for (const [table, ids] of [[s.projects, input.projectIds], [s.skills, input.skillIds]] as const) {
      if (ids.length && (await tx.select({ id: table.id }).from(table).where(and(eq(table.userId, userId), inArray(table.id, ids)))).length !== ids.length) throw new DomainError("Confira os vínculos selecionados.");
    }
    const { id, expectedVersion, projectIds, skillIds, ...values } = input;
    await tx.update(s.driveShortcuts).set({ ...values, groupId: values.groupId || null, version: expectedVersion + 1 }).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, id)));
    await tx.delete(s.driveProjects).where(and(eq(s.driveProjects.userId, userId), eq(s.driveProjects.shortcutId, id)));
    await tx.delete(s.driveSkills).where(and(eq(s.driveSkills.userId, userId), eq(s.driveSkills.shortcutId, id)));
    if (projectIds.length) await tx.insert(s.driveProjects).values(projectIds.map(projectId => ({ userId, shortcutId: id, projectId })));
    if (skillIds.length) await tx.insert(s.driveSkills).values(skillIds.map(skillId => ({ userId, shortcutId: id, skillId })));
  });
}
export async function saveDriveGroup(db: Database, userId: string, raw: unknown) {
  const input = groupInput.parse(raw), id = input.id || randomUUID();
  await db.transaction(async tx => {
    await lockDriveOwner(tx, userId);
    const [current] = input.id ? await tx.select().from(s.driveGroups).where(and(eq(s.driveGroups.userId, userId), eq(s.driveGroups.id, id))).for("update") : [];
    if (input.id ? !current || current.version !== input.expectedVersion : input.expectedVersion !== 0) throw driveConflict();
    const values = { name: input.name, sortOrder: input.sortOrder };
    if (current) await tx.update(s.driveGroups).set({ ...values, version: current.version + 1 }).where(and(eq(s.driveGroups.userId, userId), eq(s.driveGroups.id, id)));
    else await tx.insert(s.driveGroups).values({ id, userId, ...values });
  }); return id;
}
export function homeDrive(db: Database, userId: string) { return db.select({ id: s.driveShortcuts.id, label: s.driveShortcuts.label, icon: s.driveShortcuts.icon, color: s.driveShortcuts.color }).from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.showOnHome, true))).orderBy(asc(s.driveShortcuts.sortOrder), asc(s.driveShortcuts.id)).limit(6); }
