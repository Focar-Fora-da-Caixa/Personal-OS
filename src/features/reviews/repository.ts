import { randomUUID } from "node:crypto";
import { and, count, countDistinct, desc, eq, exists, gt, gte, inArray, isNull, lte, ne, or, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { readWeek } from "@/features/planning/repository";
import { REVIEW_TEMPLATE_VERSION, reviewPeriod, reviewTypes, type ReviewType, type ReviewMetrics, type reviewInput, type reopenReviewInput } from "./domain";

type Database = MySql2Database<typeof s>;
type Reader = Pick<Database, "select">;
const conflict = () => new DomainError("Esta revisão mudou em outra aba. Recarregue antes de salvar novamente.");
export async function readReview(db: Reader, userId: string, id: string, lock = false) {
  const query = db.select().from(s.reviews).where(and(eq(s.reviews.userId, userId), eq(s.reviews.id, id), inArray(s.reviews.type, reviewTypes)));
  const [review] = await (lock ? query.for("update") : query);
  return review;
}
export async function readReviewWeek(db: Database, userId: string, date: string, weekStartsOn: number) {
  const [existing] = await db.select().from(s.reviews).where(and(eq(s.reviews.userId, userId), eq(s.reviews.type, "weekly"), lte(s.reviews.startsOn, date), gte(s.reviews.endsOn, date)));
  if (existing) return { review: existing, startsOn: existing.startsOn, endsOn: existing.endsOn, weeklyPlanId: existing.weeklyPlanId };
  const week = await readWeek(db, userId, date, weekStartsOn);
  return { review: undefined, startsOn: week.startsOn, endsOn: week.endsOn, weeklyPlanId: week.plan?.id ?? null };
}
export async function readReviewPeriod(db: Database, userId: string, date: string, type: ReviewType, weekStartsOn: number) {
  if (type === "weekly") return readReviewWeek(db, userId, date, weekStartsOn);
  const period = reviewPeriod(type, date, weekStartsOn);
  const [review] = await db.select().from(s.reviews).where(and(eq(s.reviews.userId, userId), eq(s.reviews.type, type), eq(s.reviews.startsOn, period.startsOn)));
  return { ...period, review, weeklyPlanId: null };
}
export async function reviewMetrics(db: Reader, userId: string, startsOn: string, endsOn: string, today: string): Promise<ReviewMetrics> {
  const [[tasks], [logs]] = await Promise.all([
    db.select({ planned: count(), done: sql<number>`COALESCE(SUM(CASE WHEN ${s.tasks.status} = 'done' THEN 1 ELSE 0 END), 0)` }).from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), ne(s.tasks.status, "canceled"), gte(s.tasks.scheduledDate, startsOn), lte(s.tasks.scheduledDate, endsOn))),
    db.select({ entries: count(), days: countDistinct(s.habitLogs.date) }).from(s.habitLogs).where(and(eq(s.habitLogs.userId, userId), gte(s.habitLogs.date, startsOn), lte(s.habitLogs.date, [today, endsOn].sort()[0]), gt(s.habitLogs.quantity, "0"))),
  ]);
  const plannedTasks = Number(tasks.planned), completedTasks = Number(tasks.done);
  return { ruleVersion: 1, plannedTasks, completedTasks, pendingTasks: plannedTasks - completedTasks, habitEntries: Number(logs.entries), habitDays: Number(logs.days), computedAt: new Date().toISOString(), asOfDate: today };
}
export function listReviewEvents(db: Reader, userId: string, reviewId: string) {
  return db.select().from(s.reviewEvents).where(and(eq(s.reviewEvents.userId, userId), eq(s.reviewEvents.reviewId, reviewId))).orderBy(desc(s.reviewEvents.reviewVersion));
}
export function listReviews(db: Reader, userId: string, query: string, state: string, type?: ReviewType) {
  const q = query.trim().toLocaleLowerCase("pt-BR").slice(0, 160);
  const reflectionText = (answers: typeof s.reviews.answers | typeof s.reviewEvents.answers) => sql`CONCAT_WS(' ', JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.wins')), JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.challenges')), JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.lessons')), JSON_UNQUOTE(JSON_EXTRACT(${answers}, '$.nextSteps')))`;
  const search = q ? or(
    sql`LOCATE(${q}, LOWER(CONCAT_WS(' ', ${s.reviews.startsOn}, ${s.reviews.endsOn}, DATE_FORMAT(${s.reviews.startsOn}, '%d/%m/%Y'), DATE_FORMAT(${s.reviews.endsOn}, '%d/%m/%Y'), ${reflectionText(s.reviews.answers)}))) > 0`,
    exists(db.select({ id: s.reviewEvents.id }).from(s.reviewEvents).where(and(eq(s.reviewEvents.userId, userId), eq(s.reviewEvents.reviewId, s.reviews.id), sql`LOCATE(${q}, LOWER(${reflectionText(s.reviewEvents.answers)})) > 0`))),
  ) : undefined;
  return db.select().from(s.reviews).where(and(eq(s.reviews.userId, userId), type ? eq(s.reviews.type, type) : inArray(s.reviews.type, reviewTypes), state === "draft" || state === "completed" ? eq(s.reviews.state, state) : undefined, search)).orderBy(desc(s.reviews.startsOn)).limit(51);
}
export async function saveReview(db: Database, userId: string, today: string, timezone: string, weekStartsOn: number, input: z.infer<typeof reviewInput>) {
  return db.transaction(tx => saveReviewInTransaction(tx, userId, today, timezone, weekStartsOn, input));
}
export async function saveReviewInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, today: string, timezone: string, weekStartsOn: number, input: z.infer<typeof reviewInput>) {
    // Serializes first creation and overlap checks for this owner.
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const type = input.type ?? "weekly";
    if (type === "daily" && input.startsOn !== input.endsOn) throw new DomainError("O encerramento diário deve abranger uma única data.");
    const current = input.id ? await readReview(tx, userId, input.id, true) : undefined;
    if (input.id && (!current || current.version !== input.expectedVersion || current.type !== type)) throw conflict();
    if (!input.id && input.expectedVersion !== 0) throw conflict();
    if (current?.state === "completed") throw new DomainError("Reabra a revisão antes de alterar suas reflexões.");
    let startsOn = current?.startsOn, endsOn = current?.endsOn, weeklyPlanId = current?.weeklyPlanId ?? null;
    if (!current) {
      const period = type === "weekly" ? await readWeek(tx, userId, input.startsOn, weekStartsOn) : reviewPeriod(type, input.startsOn, weekStartsOn);
      startsOn = period.startsOn; endsOn = period.endsOn; weeklyPlanId = "plan" in period ? period.plan?.id ?? null : null;
      const [overlap] = await tx.select().from(s.reviews).where(and(eq(s.reviews.userId, userId), eq(s.reviews.type, type), lte(s.reviews.startsOn, endsOn), gte(s.reviews.endsOn, startsOn)));
      if (overlap) throw new DomainError("Este período já tem uma revisão ou cruza outra revisão do mesmo tipo. Abra a revisão existente no histórico.");
    }
    if (startsOn !== input.startsOn || endsOn !== input.endsOn) throw conflict();
    if (!startsOn || !endsOn || startsOn > today) throw new DomainError("A revisão fica disponível quando o período começar.");
    if (input.operation === "complete" && endsOn > today) throw new DomainError("Você pode concluir a revisão no último dia do período ou depois. Por enquanto, salve o rascunho.");
    const answers = { wins: input.wins, challenges: input.challenges, lessons: input.lessons, nextSteps: input.nextSteps };
    if (input.operation === "complete" && !Object.values(answers).some(value => value.trim())) throw new DomainError("Escreva ao menos uma reflexão antes de concluir.");
    const id = current?.id ?? randomUUID(), version = (current?.version ?? 0) + 1;
    const completed = input.operation === "complete";
    const snapshot = completed ? await reviewMetrics(tx, userId, startsOn, endsOn, today) : null;
    const completedAt = completed ? new Date() : null;
    const values = { answers, metricsSnapshot: snapshot, completedAt, state: completed ? "completed" as const : "draft" as const, version };
    if (current) await tx.update(s.reviews).set(values).where(and(eq(s.reviews.userId, userId), eq(s.reviews.id, id), eq(s.reviews.version, input.expectedVersion)));
    else await tx.insert(s.reviews).values({ id, userId, type, startsOn, endsOn, weeklyPlanId, timezone, templateVersion: REVIEW_TEMPLATE_VERSION, ...values });
    if (completed) await tx.insert(s.reviewEvents).values({ id: randomUUID(), userId, reviewId: id, kind: "completed", reviewVersion: version, templateVersion: REVIEW_TEMPLATE_VERSION, answers, metricsSnapshot: snapshot, occurredAt: completedAt! });
    return id;
}
// Existing weekly callers remain pinned to their original type.
export function saveWeeklyReview(db: Database, userId: string, today: string, timezone: string, weekStartsOn: number, input: z.infer<typeof reviewInput>) {
  return saveReview(db, userId, today, timezone, weekStartsOn, { ...input, type: "weekly" });
}
export async function reopenReview(db: Database, userId: string, input: z.infer<typeof reopenReviewInput>) {
  await db.transaction(async tx => {
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const review = await readReview(tx, userId, input.id, true);
    if (!review || review.version !== input.expectedVersion) throw conflict();
    if (review.state !== "completed") throw new DomainError("Esta revisão já está em rascunho.");
    await tx.update(s.reviews).set({ state: "draft", completedAt: null, metricsSnapshot: null, version: review.version + 1 }).where(and(eq(s.reviews.userId, userId), eq(s.reviews.id, review.id), eq(s.reviews.version, input.expectedVersion)));
    await tx.insert(s.reviewEvents).values({ id: randomUUID(), userId, reviewId: review.id, kind: "reopened", reviewVersion: review.version + 1, templateVersion: review.templateVersion });
  });
}
