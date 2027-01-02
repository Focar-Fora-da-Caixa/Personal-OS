import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, exists, gte, inArray, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { journalInput, journalVersionInput, type JournalFilters } from "./domain";

type Database = MySql2Database<typeof s>;
const conflict = () => new DomainError("Este registro mudou em outra aba. Recarregue antes de salvar novamente.");
export async function readJournal(db: Database, userId: string, id: string) {
  const [entry] = await db.select().from(s.journalEntries).where(and(eq(s.journalEntries.userId, userId), eq(s.journalEntries.id, id)));
  if (!entry) return undefined;
  const [goals, projects, reviews] = await Promise.all([
    db.select({ id: s.journalGoals.goalId }).from(s.journalGoals).where(and(eq(s.journalGoals.userId, userId), eq(s.journalGoals.entryId, id))),
    db.select({ id: s.journalProjects.projectId }).from(s.journalProjects).where(and(eq(s.journalProjects.userId, userId), eq(s.journalProjects.entryId, id))),
    db.select({ id: s.journalReviews.reviewId }).from(s.journalReviews).where(and(eq(s.journalReviews.userId, userId), eq(s.journalReviews.entryId, id))),
  ]);
  return { entry, goalIds: goals.map(row => row.id), projectIds: projects.map(row => row.id), reviewIds: reviews.map(row => row.id) };
}
export function listJournal(db: Database, userId: string, filters: JournalFilters) {
  const e = s.journalEntries;
  return db.select({ id: e.id, date: e.date, title: e.title, kind: e.kind, archivedAt: e.archivedAt }).from(e).where(and(eq(e.userId, userId), filters.state === "active" ? isNull(e.archivedAt) : filters.state === "archived" ? isNotNull(e.archivedAt) : undefined,
    filters.q ? sql`LOCATE(${filters.q.toLocaleLowerCase("pt-BR")}, LOWER(CONCAT_WS(' ', ${e.title}, ${e.body}, ${e.date}))) > 0` : undefined,
    filters.kind ? eq(e.kind, filters.kind) : undefined, filters.from ? gte(e.date, filters.from) : undefined, filters.to ? lte(e.date, filters.to) : undefined, filters.area ? eq(e.areaId, filters.area) : undefined,
    filters.goal ? exists(db.select({ id: s.journalGoals.entryId }).from(s.journalGoals).where(and(eq(s.journalGoals.userId, userId), eq(s.journalGoals.entryId, e.id), eq(s.journalGoals.goalId, filters.goal)))) : undefined,
    filters.project ? exists(db.select({ id: s.journalProjects.entryId }).from(s.journalProjects).where(and(eq(s.journalProjects.userId, userId), eq(s.journalProjects.entryId, e.id), eq(s.journalProjects.projectId, filters.project)))) : undefined,
    filters.review ? exists(db.select({ id: s.journalReviews.entryId }).from(s.journalReviews).where(and(eq(s.journalReviews.userId, userId), eq(s.journalReviews.entryId, e.id), eq(s.journalReviews.reviewId, filters.review)))) : undefined,
  )).orderBy(desc(e.date), desc(e.createdAt), desc(e.id)).limit(31).offset((filters.page - 1) * 30);
}
export async function journalOptions(db: Database, userId: string) {
  const [areas, goals, projects, reviews] = await Promise.all([
    db.select({ id: s.areas.id, name: s.areas.name, archivedAt: s.areas.archivedAt }).from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.sortOrder)),
    db.select({ id: s.goals.id, title: s.goals.title, archivedAt: s.goals.archivedAt }).from(s.goals).where(eq(s.goals.userId, userId)).orderBy(asc(s.goals.title)),
    db.select({ id: s.projects.id, title: s.projects.title, archivedAt: s.projects.archivedAt }).from(s.projects).where(eq(s.projects.userId, userId)).orderBy(asc(s.projects.title)),
    db.select({ id: s.reviews.id, type: s.reviews.type, startsOn: s.reviews.startsOn, endsOn: s.reviews.endsOn }).from(s.reviews).where(eq(s.reviews.userId, userId)).orderBy(desc(s.reviews.startsOn)),
  ]);
  return { areas, goals, projects, reviews };
}
export async function saveJournal(db: Database, userId: string, raw: unknown) {
  return db.transaction(tx => saveJournalInTransaction(tx, userId, raw));
}
export async function saveJournalInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, raw: unknown) {
  const input = journalInput.parse(raw), id = input.id || randomUUID();
    const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    if (!owner) throw conflict();
    const [current] = input.id ? await tx.select().from(s.journalEntries).where(and(eq(s.journalEntries.userId, userId), eq(s.journalEntries.id, id))).for("update") : [];
    if (input.id ? !current || current.version !== input.expectedVersion : input.expectedVersion !== 0) throw conflict();
    if (current?.archivedAt) throw new DomainError("Restaure este registro antes de editar.");
    if (input.areaId) {
      const [area] = await tx.select({ id: s.areas.id }).from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, input.areaId)));
      if (!area) throw new DomainError("Escolha uma área da sua conta.");
    }
    for (const [table, ids] of [[s.goals, input.goalIds], [s.projects, input.projectIds], [s.reviews, input.reviewIds]] as const) {
      if (ids.length && (await tx.select({ id: table.id }).from(table).where(and(eq(table.userId, userId), inArray(table.id, ids)))).length !== ids.length) throw new DomainError("Um dos vínculos não está disponível na sua conta. Confira os vínculos.");
    }
    const values = { date: input.date, title: input.title, body: input.body, kind: input.kind, areaId: input.areaId };
    if (current) await tx.update(s.journalEntries).set({ ...values, version: current.version + 1 }).where(and(eq(s.journalEntries.userId, userId), eq(s.journalEntries.id, id)));
    else await tx.insert(s.journalEntries).values({ id, userId, ...values });
    for (const table of [s.journalGoals, s.journalProjects, s.journalReviews]) await tx.delete(table).where(and(eq(table.userId, userId), eq(table.entryId, id)));
    if (input.goalIds.length) await tx.insert(s.journalGoals).values(input.goalIds.map(goalId => ({ userId, entryId: id, goalId })));
    if (input.projectIds.length) await tx.insert(s.journalProjects).values(input.projectIds.map(projectId => ({ userId, entryId: id, projectId })));
    if (input.reviewIds.length) await tx.insert(s.journalReviews).values(input.reviewIds.map(reviewId => ({ userId, entryId: id, reviewId })));

  return id;
}
export async function toggleJournalArchive(db: Database, userId: string, raw: unknown) {
  const input = journalVersionInput.parse(raw);
  const [result] = await db.update(s.journalEntries).set({ archivedAt: input.operation === "archive" ? new Date() : null, version: sql`${s.journalEntries.version} + 1` }).where(and(eq(s.journalEntries.userId, userId), eq(s.journalEntries.id, input.id), eq(s.journalEntries.version, input.expectedVersion), input.operation === "archive" ? isNull(s.journalEntries.archivedAt) : isNotNull(s.journalEntries.archivedAt)));
  if (result.affectedRows !== 1) throw conflict();
}
