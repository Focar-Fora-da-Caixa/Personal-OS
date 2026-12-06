import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { resourceInput, sessionInput, skillInput, skillStateInput } from "./domain";

type Database = MySql2Database<typeof s>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const conflict = () => new DomainError("Este registro mudou em outra aba. Recarregue para continuar.");
async function lockOwner(tx: Tx, userId: string) { const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update"); if (!owner) throw conflict(); }
async function editableSkill(tx: Tx, userId: string, id: string) {
  await lockOwner(tx, userId);
  const [skill] = await tx.select().from(s.skills).where(and(eq(s.skills.userId, userId), eq(s.skills.id, id))).for("update");
  if (!skill) throw new DomainError("Habilidade não encontrada.");
  if (skill.archivedAt) throw new DomainError("Restaure a habilidade antes de editar ou registrar novos estudos.");
  return skill;
}
export async function skillOptions(db: Database, userId: string) {
  const [areas, goals, habits, projects] = await Promise.all([
    db.select({ id: s.areas.id, label: s.areas.name, archivedAt: s.areas.archivedAt }).from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder)),
    db.select({ id: s.goals.id, label: s.goals.title, archivedAt: s.goals.archivedAt }).from(s.goals).where(eq(s.goals.userId, userId)).orderBy(asc(s.goals.title)),
    db.select({ id: s.habits.id, label: s.habits.name, archivedAt: s.habits.archivedAt }).from(s.habits).where(eq(s.habits.userId, userId)).orderBy(asc(s.habits.name)),
    db.select({ id: s.projects.id, label: s.projects.title, archivedAt: s.projects.archivedAt }).from(s.projects).where(eq(s.projects.userId, userId)).orderBy(asc(s.projects.title)),
  ]); return { areas, goals, habits, projects };
}
export async function readSkill(db: Database, userId: string, id: string) {
  const [skill] = await db.select().from(s.skills).where(and(eq(s.skills.userId, userId), eq(s.skills.id, id)));
  if (!skill) return undefined;
  const [goals, habits, projects] = await Promise.all([
    db.select({ id: s.skillGoals.goalId }).from(s.skillGoals).where(and(eq(s.skillGoals.userId, userId), eq(s.skillGoals.skillId, id))),
    db.select({ id: s.skillHabits.habitId }).from(s.skillHabits).where(and(eq(s.skillHabits.userId, userId), eq(s.skillHabits.skillId, id))),
    db.select({ id: s.skillProjects.projectId }).from(s.skillProjects).where(and(eq(s.skillProjects.userId, userId), eq(s.skillProjects.skillId, id))),
  ]); return { skill, goalIds: goals.map(row => row.id), habitIds: habits.map(row => row.id), projectIds: projects.map(row => row.id) };
}
export function listSkills(db: Database, userId: string, q = "", state = "active", page = 1) {
  return db.select({ id: s.skills.id, name: s.skills.name, manualProgress: s.skills.manualProgress, archivedAt: s.skills.archivedAt }).from(s.skills).where(and(eq(s.skills.userId, userId), state === "archived" ? isNotNull(s.skills.archivedAt) : state === "all" ? undefined : isNull(s.skills.archivedAt), q.trim() ? sql`LOCATE(${q.trim().toLocaleLowerCase("pt-BR").slice(0, 160)}, LOWER(CONCAT_WS(' ', ${s.skills.name}, ${s.skills.objective}, ${s.skills.studyPlan}))) > 0` : undefined)).orderBy(asc(s.skills.name), asc(s.skills.id)).limit(31).offset((page - 1) * 30);
}
export async function studyStats(db: Database, userId: string, today: string, skillId?: string) {
  return db.select({ skillId: s.studySessions.skillId, sessions: count(), minutes: sql<string>`COALESCE(SUM(${s.studySessions.durationMinutes}), 0)`, monthMinutes: sql<string>`COALESCE(SUM(CASE WHEN ${s.studySessions.date} >= ${today.slice(0, 7) + "-01"} THEN ${s.studySessions.durationMinutes} ELSE 0 END), 0)` }).from(s.studySessions).where(and(eq(s.studySessions.userId, userId), lte(s.studySessions.date, today), skillId ? eq(s.studySessions.skillId, skillId) : undefined)).groupBy(s.studySessions.skillId);
}
export function listSessions(db: Database, userId: string, skillId: string, page = 1) { return db.select().from(s.studySessions).where(and(eq(s.studySessions.userId, userId), eq(s.studySessions.skillId, skillId))).orderBy(desc(s.studySessions.date), desc(s.studySessions.createdAt), desc(s.studySessions.id)).limit(31).offset((page - 1) * 30); }
export function listResources(db: Database, userId: string, skillId: string) { return db.select().from(s.skillResources).where(and(eq(s.skillResources.userId, userId), eq(s.skillResources.skillId, skillId))).orderBy(asc(s.skillResources.label), asc(s.skillResources.id)); }
export async function readStudySession(db: Database, userId: string, skillId: string, id: string) { const [row] = await db.select().from(s.studySessions).where(and(eq(s.studySessions.userId, userId), eq(s.studySessions.skillId, skillId), eq(s.studySessions.id, id))); return row; }
export async function readResource(db: Database, userId: string, skillId: string, id: string) { const [row] = await db.select().from(s.skillResources).where(and(eq(s.skillResources.userId, userId), eq(s.skillResources.skillId, skillId), eq(s.skillResources.id, id))); return row; }
export async function saveSkill(db: Database, userId: string, raw: unknown) {
  const input = skillInput.parse(raw), id = input.id || randomUUID();
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [current] = input.id ? await tx.select().from(s.skills).where(and(eq(s.skills.userId, userId), eq(s.skills.id, id))).for("update") : [];
    if (input.id ? !current || current.version !== input.expectedVersion : input.expectedVersion !== 0) throw conflict();
    if (current?.archivedAt) throw new DomainError("Restaure a habilidade antes de editar.");
    const [area] = await tx.select({ id: s.areas.id }).from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, input.areaId))); if (!area) throw new DomainError("Escolha uma área da sua conta.");
    for (const [table, ids] of [[s.goals, input.goalIds], [s.habits, input.habitIds], [s.projects, input.projectIds]] as const) if (ids.length && (await tx.select({ id: table.id }).from(table).where(and(eq(table.userId, userId), inArray(table.id, ids)))).length !== ids.length) throw new DomainError("Confira os vínculos: um dos registros não está disponível na sua conta.");
    const { goalIds, habitIds, projectIds, expectedVersion, id: ignored, ...values } = input; void expectedVersion; void ignored;
    if (current) await tx.update(s.skills).set({ ...values, version: current.version + 1 }).where(and(eq(s.skills.userId, userId), eq(s.skills.id, id)));
    else await tx.insert(s.skills).values({ id, userId, ...values });
    for (const table of [s.skillGoals, s.skillHabits, s.skillProjects]) await tx.delete(table).where(and(eq(table.userId, userId), eq(table.skillId, id)));
    if (goalIds.length) await tx.insert(s.skillGoals).values(goalIds.map(goalId => ({ userId, skillId: id, goalId })));
    if (habitIds.length) await tx.insert(s.skillHabits).values(habitIds.map(habitId => ({ userId, skillId: id, habitId })));
    if (projectIds.length) await tx.insert(s.skillProjects).values(projectIds.map(projectId => ({ userId, skillId: id, projectId })));
  }); return id;
}
export async function saveStudySession(db: Database, userId: string, today: string, raw: unknown) {
  const input = sessionInput.parse(raw); if (input.date > today) throw new DomainError("Registre somente sessões já realizadas.");
  await db.transaction(async tx => {
    await editableSkill(tx, userId, input.skillId);
    const [current] = await tx.select().from(s.studySessions).where(and(eq(s.studySessions.userId, userId), eq(s.studySessions.id, input.id))).for("update");
    const { expectedVersion, id, ...values } = input;
    if (current && expectedVersion === 0 && current.skillId === input.skillId && current.date === input.date && current.durationMinutes === input.durationMinutes && current.notes === input.notes && current.learning === input.learning) return;
    if (current ? current.skillId !== input.skillId || current.version !== expectedVersion : expectedVersion !== 0) throw conflict();
    if (current) await tx.update(s.studySessions).set({ ...values, version: current.version + 1 }).where(and(eq(s.studySessions.userId, userId), eq(s.studySessions.id, id)));
    else await tx.insert(s.studySessions).values({ id, userId, ...values });
  }); return input.id;
}
export async function saveResource(db: Database, userId: string, raw: unknown) {
  const input = resourceInput.parse(raw);
  await db.transaction(async tx => {
    await editableSkill(tx, userId, input.skillId);
    const [current] = await tx.select().from(s.skillResources).where(and(eq(s.skillResources.userId, userId), eq(s.skillResources.id, input.id))).for("update");
    const { expectedVersion, id, ...values } = input;
    if (current && expectedVersion === 0 && current.skillId === input.skillId && current.label === input.label && current.url === input.url) return;
    if (current ? current.skillId !== input.skillId || current.version !== expectedVersion : expectedVersion !== 0) throw conflict();
    if (current) await tx.update(s.skillResources).set({ ...values, version: current.version + 1 }).where(and(eq(s.skillResources.userId, userId), eq(s.skillResources.id, id)));
    else await tx.insert(s.skillResources).values({ id, userId, ...values });
  }); return input.id;
}
export async function changeSkillState(db: Database, userId: string, raw: unknown) {
  const input = skillStateInput.parse(raw);
  const [result] = await db.update(s.skills).set({ archivedAt: input.operation === "archive" ? new Date() : null, version: sql`${s.skills.version} + 1` }).where(and(eq(s.skills.userId, userId), eq(s.skills.id, input.id), eq(s.skills.version, input.expectedVersion), input.operation === "archive" ? isNull(s.skills.archivedAt) : isNotNull(s.skills.archivedAt)));
  if (result.affectedRows !== 1) throw conflict();
}
