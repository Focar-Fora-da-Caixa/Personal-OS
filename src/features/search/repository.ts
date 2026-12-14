import { and, desc, eq, exists, inArray, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import type { AnyMySqlColumn, AnyMySqlTable } from "drizzle-orm/mysql-core";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { reviewTypes } from "@/features/reviews/domain";
import { searchInput, searchItemHref, type SearchGroup, type SearchKind } from "./domain";

type Database = MySql2Database<typeof s>;
type Source = {
  kind: SearchKind; table: AnyMySqlTable; id: AnyMySqlColumn; owner: AnyMySqlColumn;
  updatedAt: AnyMySqlColumn; title: SQL<string>; text: SQL;
  archivedAt?: AnyMySqlColumn; date?: AnyMySqlColumn; parentId?: AnyMySqlColumn;
  extraMatch?: (db: Database, userId: string, query: string) => SQL | undefined;
  valid?: SQL;
};
const literalContains = (query: string, expression: SQL) => sql`LOCATE(${query}, LOWER(${expression})) > 0`;
const reviewText = (answers: typeof s.reviews.answers | typeof s.reviewEvents.answers) => sql`CONCAT_WS(' ', JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.wins')), JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.challenges')), JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.lessons')), JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.nextSteps')))`;
const reviewTitle = sql<string>`CASE ${s.reviews.type} WHEN 'daily' THEN 'Encerramento do dia' WHEN 'weekly' THEN 'Revisão semanal' WHEN 'monthly' THEN 'Revisão mensal' WHEN 'quarterly' THEN 'Revisão trimestral' WHEN 'annual' THEN 'Revisão anual' ELSE 'Revisão' END`;
const sources: Source[] = [
  { kind: "identity", table: s.identityTraits, id: s.identityTraits.id, owner: s.identityTraits.userId, updatedAt: s.identityTraits.updatedAt, title: sql<string>`${s.identityTraits.name}`, text: sql`CONCAT_WS(' ', ${s.identityTraits.name}, ${s.identityTraits.practice})` },
  { kind: "task", table: s.tasks, id: s.tasks.id, owner: s.tasks.userId, updatedAt: s.tasks.updatedAt, archivedAt: s.tasks.archivedAt, date: s.tasks.scheduledDate, title: sql<string>`${s.tasks.title}`, text: sql`CONCAT_WS(' ', ${s.tasks.title}, ${s.tasks.description})` },
  { kind: "project", table: s.projects, id: s.projects.id, owner: s.projects.userId, updatedAt: s.projects.updatedAt, archivedAt: s.projects.archivedAt, title: sql<string>`${s.projects.title}`, text: sql`CONCAT_WS(' ', ${s.projects.title}, ${s.projects.description})` },
  { kind: "goal", table: s.goals, id: s.goals.id, owner: s.goals.userId, updatedAt: s.goals.updatedAt, archivedAt: s.goals.archivedAt, date: s.goals.dueDate, title: sql<string>`${s.goals.title}`, text: sql`CONCAT_WS(' ', ${s.goals.title}, ${s.goals.description})` },
  { kind: "habit", table: s.habits, id: s.habits.id, owner: s.habits.userId, updatedAt: s.habits.updatedAt, archivedAt: s.habits.archivedAt, title: sql<string>`${s.habits.name}`, text: sql`${s.habits.name}` },
  { kind: "area", table: s.areas, id: s.areas.id, owner: s.areas.userId, updatedAt: s.areas.updatedAt, archivedAt: s.areas.archivedAt, title: sql<string>`${s.areas.name}`, text: sql`CONCAT_WS(' ', ${s.areas.name}, ${s.areas.description})` },
  { kind: "skill", table: s.skills, id: s.skills.id, owner: s.skills.userId, updatedAt: s.skills.updatedAt, archivedAt: s.skills.archivedAt, title: sql<string>`${s.skills.name}`, text: sql`CONCAT_WS(' ', ${s.skills.name}, ${s.skills.objective}, ${s.skills.studyPlan}, ${s.skills.currentLevel}, ${s.skills.desiredLevel})` },
  { kind: "journal", table: s.journalEntries, id: s.journalEntries.id, owner: s.journalEntries.userId, updatedAt: s.journalEntries.updatedAt, archivedAt: s.journalEntries.archivedAt, date: s.journalEntries.date, title: sql<string>`COALESCE(NULLIF(${s.journalEntries.title}, ''), 'Registro do diário')`, text: sql`CONCAT_WS(' ', ${s.journalEntries.title}, ${s.journalEntries.body}, ${s.journalEntries.date})` },
  { kind: "review", table: s.reviews, id: s.reviews.id, owner: s.reviews.userId, updatedAt: s.reviews.updatedAt, date: s.reviews.startsOn, title: reviewTitle, valid: inArray(s.reviews.type, reviewTypes),
    text: sql`CONCAT_WS(' ', ${reviewTitle}, ${s.reviews.startsOn}, ${s.reviews.endsOn}, DATE_FORMAT(${s.reviews.startsOn}, '%d/%m/%Y'), DATE_FORMAT(${s.reviews.endsOn}, '%d/%m/%Y'), ${reviewText(s.reviews.answers)})`,
    extraMatch: (db, userId, query) => exists(db.select({ id: s.reviewEvents.id }).from(s.reviewEvents).where(and(eq(s.reviewEvents.userId, userId), eq(s.reviewEvents.reviewId, s.reviews.id), literalContains(query, reviewText(s.reviewEvents.answers))))),
  },
  { kind: "file", table: s.driveShortcuts, id: s.driveShortcuts.id, owner: s.driveShortcuts.userId, updatedAt: s.driveShortcuts.updatedAt, title: sql<string>`${s.driveShortcuts.label}`, text: sql`CONCAT_WS(' ', ${s.driveShortcuts.label}, ${s.driveShortcuts.originalName})` },
  { kind: "material", table: s.skillResources, id: s.skillResources.id, owner: s.skillResources.userId, updatedAt: s.skillResources.updatedAt, parentId: s.skillResources.skillId, title: sql<string>`${s.skillResources.label}`, text: sql`${s.skillResources.label}`,
    // The parent determines archival status; no cross-account parent lookup.
    extraMatch: undefined,
  },
];

export async function searchAccount(db: Database, userId: string, raw: unknown): Promise<SearchGroup[]> {
  const filters = searchInput.parse(raw), query = filters.q.toLocaleLowerCase("pt-BR");
  const selected = sources.filter(source => filters.kind === "all" || filters.kind === source.kind);
  const size = filters.kind === "all" ? 5 : 20;
  return Promise.all(selected.map(async source => {
    const materialArchive = source.kind === "material" ? exists(db.select({ id: s.skills.id }).from(s.skills).where(and(eq(s.skills.userId, userId), eq(s.skills.id, s.skillResources.skillId), isNotNull(s.skills.archivedAt)))) : undefined;
    if (!source.archivedAt && !materialArchive && filters.state === "archived") return { kind: source.kind, items: [], hasMore: false };
    const archived = source.archivedAt ? sql<number>`${source.archivedAt} IS NOT NULL` : materialArchive ? sql<number>`${materialArchive}` : sql<number>`0`;
    const archiveFilter = filters.state === "all" ? undefined : source.archivedAt ? (filters.state === "archived" ? isNotNull(source.archivedAt) : isNull(source.archivedAt)) : materialArchive ? sql`${archived} = ${filters.state === "archived" ? 1 : 0}` : undefined;
    const rank = sql<number>`CASE WHEN LOWER(${source.title}) = ${query} THEN 0 WHEN LOCATE(${query}, LOWER(${source.title})) = 1 THEN 1 WHEN LOCATE(${query}, LOWER(${source.title})) > 0 THEN 2 ELSE 3 END`;
    const rows = await db.select({
      id: sql<string>`${source.id}`, title: source.title, archived,
      date: source.date ? sql<string | null>`DATE_FORMAT(${source.date}, '%Y-%m-%d')` : sql<string | null>`NULL`,
      parentId: source.parentId ? sql<string>`${source.parentId}` : sql<string>`''`,
    }).from(source.table).where(and(eq(source.owner, userId), archiveFilter, source.valid, or(literalContains(query, source.text), source.extraMatch?.(db, userId, query)))).orderBy(rank, desc(source.updatedAt), source.id).limit(size + 1).offset((filters.page - 1) * size);
    return { kind: source.kind, hasMore: rows.length > size, items: rows.slice(0, size).map(row => ({ id: row.id, title: row.title, date: row.date, archived: Number(row.archived) === 1, href: searchItemHref(source.kind, row.id, Number(row.archived) === 1, row.parentId) })) };
  }));
}
