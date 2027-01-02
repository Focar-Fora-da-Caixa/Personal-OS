import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { DateTime } from "luxon";
import * as s from "@/lib/db/schema";
import { readGuide, preparePeriodInTransaction, decideGuideInTransaction } from "@/features/guide/repository";
import { guideKinds, prepareInput, decisionInput } from "@/features/guide/domain";
import { civilDate, habitLogInput } from "@/features/daily/domain";
import { readPlan, listHabitDays, recordHabitInTransaction, habitHistory } from "@/features/daily/repository";
import { readWeek } from "@/features/planning/repository";
import { readReviewPeriod, saveReviewInTransaction } from "@/features/reviews/repository";
import { reviewInput } from "@/features/reviews/domain";
import { authenticateAgent, hashSecret, lockAgentWrite, auditAgentWrite } from "./auth";
import { AgentError, idempotencyKey } from "./domain";
import { agentSettings, type AgentDatabase } from "./tasks";
import { DomainError } from "@/lib/domain-error";
import { agentJson, agentFailure, readAgentBody } from "./http";

const dateQuery = z.object({ date: civilDate.optional() }).strict();
const commands = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("prepare"), payload: prepareInput }),
  z.object({ operation: z.literal("decision"), payload: decisionInput }),
  z.object({ operation: z.literal("close"), payload: reviewInput }),
  z.object({ operation: z.literal("habit_log"), payload: habitLogInput }),
]);

type Command = z.infer<typeof commands>;

export async function handleGuideHabits(db: AgentDatabase, request: Request, resource: "guide" | "habits", stage?: string, action?: string) {
  try {
    const write = request.method === "POST";
    const principal = await authenticateAgent(db, request.headers.get("authorization"), write);
    const { userId } = principal;
    const { timezone, weekStartsOn } = await agentSettings(db, userId);
    const now = new Date(), today = DateTime.fromJSDate(now, { zone: timezone }).toISODate()!;
    if (!write) {
      const { date = today } = dateQuery.parse(Object.fromEntries(new URL(request.url).searchParams));
      if (resource === "habits") {
        const habits = await listHabitDays(db, userId, date);
        const selected = habits.filter(row => !stage || row.habit.id === stage);
        if (stage && !selected.length) throw new AgentError(404, "not_found", "Hábito não encontrado para esta data.");
        const history = stage ? (await habitHistory(db,userId,date)).filter(row => row.log.habitId === stage) : undefined;
        return agentJson({ data: selected, date, history });
      }
      const at = DateTime.fromISO(date, { zone: timezone }).set({ hour: 23 }).toJSDate();
      const guide = await readGuide(db, userId, timezone, weekStartsOn, date === today ? now : at);
      const weekDate = guide.stages.find(row => row.key === "week")?.startsOn ?? date;
      const [day, week, closure] = await Promise.all([
        readPlan(db, userId, date),
        readWeek(db, userId, weekDate, weekStartsOn),
        readReviewPeriod(db, userId, date, "daily", weekStartsOn),
      ]);
      return agentJson({ data: { ...guide, day, week, closure: closure.review ? { id: closure.review.id, version: closure.review.version, state: closure.review.state, ...(principal.canReadJournal ? { answers: closure.review.answers } : {}) } : null } });
    }
    const raw = z.record(z.string(), z.unknown()).parse(await readAgentBody(request));
    let command: Command;
    if (resource === "habits") {
      command = commands.parse({ operation: "habit_log", payload: { ...raw, id: z.uuid().parse(stage) } });
    } else {
      const kind = z.enum(guideKinds).parse(stage);
      if (action === "complete" && kind === "close") {
        if (!principal.canReadJournal) throw new AgentError(403, "insufficient_scope", "Autorize reflexões para concluir o encerramento.");
        command = commands.parse({ operation: "close", payload: { ...raw, type: "daily", operation: "complete" } });
      } else if (action === "complete") {
        command = commands.parse({ operation: "prepare", payload: { ...raw, kind } });
      } else {
        command = commands.parse({ operation: "decision", payload: { ...raw, kind, operation: action === "defer" ? "snooze" : action } });
      }
    }
    const keyHash = hashSecret(idempotencyKey(request.headers.get("idempotency-key")));
    const requestHash = hashSecret(JSON.stringify(command));
    const result = await db.transaction(async tx => {
      await lockAgentWrite(tx, principal, now);
      const [cached] = await tx.select().from(s.agentRequests).where(and(eq(s.agentRequests.tokenId, principal.tokenId), eq(s.agentRequests.keyHash, keyHash)));
      if (cached && cached.expiresAt > now) {
        if (cached.requestHash !== requestHash) throw new AgentError(409, "idempotency_conflict", "Chave já utilizada para outro comando.");
        return true;
      }
      await tx.delete(s.agentRequests).where(and(eq(s.agentRequests.tokenId, principal.tokenId), lte(s.agentRequests.expiresAt, now)));
      const requests = await tx.select({ id: s.agentRequests.id }).from(s.agentRequests).where(eq(s.agentRequests.tokenId, principal.tokenId)).limit(1000);
      if (requests.length >= 1000) throw new AgentError(429, "idempotency_limit", "Limite diário de comandos atingido.", 3600);
      if (command.operation === "prepare") await preparePeriodInTransaction(tx, userId, timezone, weekStartsOn, today, command.payload);
      else if (command.operation === "decision") await decideGuideInTransaction(tx, userId, timezone, weekStartsOn, command.payload, now);
      else if (command.operation === "close") {
        if (command.payload.startsOn !== today) throw new AgentError(400, "invalid_input", "Encerre apenas o dia atual.");
        await saveReviewInTransaction(tx, userId, today, timezone, weekStartsOn, command.payload);
      } else {
        const [habit] = await tx.select({ id: s.habits.id }).from(s.habits).where(and(eq(s.habits.userId,userId),eq(s.habits.id,command.payload.id),isNull(s.habits.archivedAt)));
        if (!habit) throw new AgentError(404, "not_found", "Hábito não encontrado.");
        await recordHabitInTransaction(tx, userId, today, command.payload);
      }
      const auditId = randomUUID();
      await tx.insert(s.agentRequests).values({ id: randomUUID(), userId, tokenId: principal.tokenId, keyHash, requestHash, resourceId: auditId, status: 200, expiresAt: new Date(now.getTime() + 86400000) });
      await auditAgentWrite(tx, principal, command.operation, auditId);
      return false;
    });
    return agentJson({ data: { recorded: true } }, 200, { "Idempotency-Replayed": String(result) });
  } catch (error) {
    return agentFailure(error instanceof DomainError ? new AgentError(409, "domain_conflict", error.message) : error);
  }
}
