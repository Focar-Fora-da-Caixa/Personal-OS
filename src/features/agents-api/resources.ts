import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, lte } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "@/lib/db/client";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { civilDate, todayIn, habitInput, planInput } from "@/features/daily/domain";
import { createHabitInTransaction, readPlan, writePlan } from "@/features/daily/repository";
import { areaInput, areaStateInput } from "@/features/areas/domain";
import { readAreas, saveAreaInTransaction, changeAreaStateInTransaction } from "@/features/areas/repository";
import { goalInput, projectInput, taskLinksInput, weekInput } from "@/features/planning/domain";
import { goalProgressInput } from "@/features/planning/goal-measurement";
import { readWeek, writeWeek, saveGoalInTransaction, saveProjectInTransaction, saveTaskLinksInTransaction, updateGoalProgressInTransaction } from "@/features/planning/repository";
import { scheduleInput, recurrenceInput } from "@/features/routines/domain";
import { changeHabitScheduleInTransaction, createRecurrenceInTransaction, listRecurrences, materializeRecurrences } from "@/features/routines/repository";
import { traitInput, valueInput } from "@/features/identity/domain";
import { readIdentity, saveTraitInTransaction } from "@/features/identity/repository";
import { journalInput } from "@/features/journal/domain";
import { saveJournalInTransaction } from "@/features/journal/repository";
import { reviewInput } from "@/features/reviews/domain";
import { saveReviewInTransaction } from "@/features/reviews/repository";
import { flowSaveInput, flowApplyInput, flowStateInput } from "@/features/day-flow/domain";
import { readFlow, saveFlowInTransaction, applyFlowInTransaction, setFlowStateInTransaction } from "@/features/day-flow/repository";
import { searchAccount } from "@/features/search/repository";
import { entryInput } from "@/features/finance/domain";
import { saveEntryInTransaction } from "@/features/finance/repository";
import { authenticateAgent, hashSecret, lockAgentWrite, auditAgentWrite, type AgentTransaction } from "./auth";
import { agentJson, agentFailure, readAgentBody } from "./http";
import { AgentError, idempotencyKey } from "./domain";
import { agentSettings, type AgentDatabase } from "./tasks";

type Context = { userId: string; timezone: string; weekStartsOn: number; today: string };
function mutation<T extends z.ZodType>(schema: T, run: (tx: AgentTransaction, ctx: Context, input: z.output<T>) => Promise<unknown>) {
  return { schema, execute: (tx: AgentTransaction, ctx: Context, raw: unknown) => run(tx, ctx, schema.parse(raw)) };
}
const mutations = {
  "POST habits": mutation(habitInput, (tx,c,input) => createHabitInTransaction(tx,c.userId,c.timezone,c.today,{...input,weekStartsOn:c.weekStartsOn})),
  "PATCH habits": mutation(scheduleInput, (tx,c,input) => changeHabitScheduleInTransaction(tx,c.userId,c.timezone,c.today,input,c.weekStartsOn)),
  "PUT plans/day": mutation(planInput, (tx,c,input) => writePlan(tx,c.userId,c.timezone,input)),
  "PUT plans/week": mutation(weekInput, (tx,c,input) => writeWeek(tx,c.userId,c.weekStartsOn,input)),
  "PATCH tasks/links": mutation(taskLinksInput, (tx,c,input) => saveTaskLinksInTransaction(tx,c.userId,input)),
  "POST recurrences": mutation(recurrenceInput, (tx,c,input) => createRecurrenceInTransaction(tx,c.userId,c.timezone,c.weekStartsOn,input)),
  "POST goals": mutation(goalInput, (tx,c,input) => saveGoalInTransaction(tx,c.userId,input)),
  "PATCH goals": mutation(goalInput, (tx,c,input) => saveGoalInTransaction(tx,c.userId,input)),
  "POST goals/measurements": mutation(goalProgressInput, (tx,c,input) => updateGoalProgressInTransaction(tx,c.userId,input)),
  "POST projects": mutation(projectInput, (tx,c,input) => saveProjectInTransaction(tx,c.userId,input)),
  "PATCH projects": mutation(projectInput, (tx,c,input) => saveProjectInTransaction(tx,c.userId,input)),
  "POST areas": mutation(areaInput, (tx,c,input) => saveAreaInTransaction(tx,c.userId,input)),
  "PATCH areas": mutation(areaInput, (tx,c,input) => saveAreaInTransaction(tx,c.userId,input)),
  "POST areas/archive": mutation(areaStateInput, (tx,c,input) => changeAreaStateInTransaction(tx,c.userId,input)),
  "POST qualities": mutation(traitInput, (tx,c,input) => saveTraitInTransaction(tx,c.userId,input)),
  "PATCH qualities": mutation(traitInput, (tx,c,input) => saveTraitInTransaction(tx,c.userId,input)),
  "PATCH values": mutation(valueInput, async (tx,c,input) => {
    const [result] = await tx.update(s.personalValues).set({ name: input.name, definition: input.definition, version: input.expectedVersion + 1 }).where(and(eq(s.personalValues.userId,c.userId),eq(s.personalValues.id,input.id),eq(s.personalValues.version,input.expectedVersion)));
    if (result.affectedRows !== 1) throw new DomainError("Este valor mudou. Recarregue antes de salvar.");
    return input.id;
  }),
  "POST journal": mutation(journalInput, (tx,c,input) => saveJournalInTransaction(tx,c.userId,input)),
  "POST reviews": mutation(reviewInput, (tx,c,input) => saveReviewInTransaction(tx,c.userId,c.today,c.timezone,c.weekStartsOn,input)),
  "PUT day-script": mutation(flowSaveInput, (tx,c,input) => saveFlowInTransaction(tx,c.userId,c.today,input)),
  "POST day-script/apply": mutation(flowApplyInput, (tx,c,input) => applyFlowInTransaction(tx,c.userId,input)),
  "POST day-script/state": mutation(flowStateInput, (tx,c,input) => setFlowStateInTransaction(tx,c.userId,c.today,input)),
  "POST finance/transactions": mutation(entryInput, (tx,c,input) => saveEntryInTransaction(tx,c.userId,c.today,input)),
};
type MutationName = keyof typeof mutations;
const notFound = () => new AgentError(404,"not_found","Recurso indisponível.");

async function readResource(db: AgentDatabase, path: string, c: Context, params: URLSearchParams, journal: boolean) {
  const { userId } = c;
  const date = civilDate.parse(params.get("date") ?? c.today);
  if (path === "plans/day") return readPlan(db,userId,date);
  if (path === "plans/week") return readWeek(db,userId,date,c.weekStartsOn);
  if (path === "areas") return readAreas(db,userId);
  if (path === "goals") return db.select().from(s.goals).where(and(eq(s.goals.userId,userId),isNull(s.goals.archivedAt))).limit(100);
  if (path === "projects") return db.select().from(s.projects).where(and(eq(s.projects.userId,userId),isNull(s.projects.archivedAt))).limit(100);
  if (path === "qualities") return readIdentity(db,userId);
  if (path === "recurrences") return listRecurrences(db,userId);
  if (path === "day-script") return readFlow(db,userId,date);
  if (path === "journal") return db.select().from(s.journalEntries).where(and(eq(s.journalEntries.userId,userId),isNull(s.journalEntries.archivedAt))).limit(100);
  if (path === "reviews") return db.select().from(s.reviews).where(eq(s.reviews.userId,userId)).limit(100);
  if (path === "finance/categories") return db.select().from(s.financeCategories).where(and(eq(s.financeCategories.userId,userId),isNull(s.financeCategories.archivedAt))).limit(100);
  if (path === "finance/accounts") return db.select().from(s.financeAccounts).where(eq(s.financeAccounts.userId,userId)).limit(100);
  if (path === "finance/transactions") return db.select().from(s.financeTransactions).where(eq(s.financeTransactions.userId,userId)).limit(100);
  if (path === "search") {
    const groups = await searchAccount(db,userId,{q:params.get("q") ?? ""});
    return groups.filter(group => (journal || !["journal","review"].includes(group.kind)) && !["file","material"].includes(group.kind));
  }
  throw notFound();
}

export async function dispatchResource(db: AgentDatabase, request: Request, path: string, id?: string) {
  try {
    const write = request.method !== "GET";
    const principal = await authenticateAgent(db,request.headers.get("authorization"),write);
    if (["journal","reviews"].includes(path) && !principal.canReadJournal) throw new AgentError(403,"insufficient_scope","Autorize diário e reflexões.");
    if (path.startsWith("finance/") && !principal.canFinance) throw new AgentError(403,"insufficient_scope","Autorize finanças.");
    const settings = await agentSettings(db,principal.userId), now = new Date();
    const ctx = { ...settings, userId: principal.userId, today: todayIn(settings.timezone,now) };
    if (!write) return agentJson({data:await readResource(db,path,ctx,new URL(request.url).searchParams,principal.canReadJournal)});
    const name = `${request.method} ${path}` as MutationName;
    if (!Object.hasOwn(mutations,name)) throw notFound();
    const raw = z.record(z.string(),z.unknown()).parse(await readAgentBody(request));
    const payload = id ? {...raw,id:z.uuid().parse(id)} : raw;
    const keyHash = hashSecret(idempotencyKey(request.headers.get("idempotency-key")));
    const requestHash = hashSecret(JSON.stringify([name,payload]));
    const result = await db.transaction(async tx => {
      await lockAgentWrite(tx,principal,now);
      const [cached] = await tx.select().from(s.agentRequests).where(and(eq(s.agentRequests.tokenId,principal.tokenId),eq(s.agentRequests.keyHash,keyHash)));
      if (cached && cached.expiresAt > now) {
        if (cached.requestHash !== requestHash) throw new AgentError(409,"idempotency_conflict","Chave já utilizada para outro comando.");
        return {id:cached.resourceId,replayed:true};
      }
      await tx.delete(s.agentRequests).where(and(eq(s.agentRequests.tokenId,principal.tokenId),lte(s.agentRequests.expiresAt,now)));
      const recent = await tx.select({id:s.agentRequests.id}).from(s.agentRequests).where(eq(s.agentRequests.tokenId,principal.tokenId)).limit(1000);
      if (recent.length >= 1000) throw new AgentError(429,"idempotency_limit","Limite diário de comandos atingido.",3600);
      const value = await mutations[name].execute(tx,ctx,payload);
      const resourceId = typeof value === "string" ? value : value && typeof value === "object" && "id" in value && typeof value.id === "string" ? value.id : typeof payload.id === "string" && payload.id ? payload.id : randomUUID();
      await tx.insert(s.agentRequests).values({id:randomUUID(),userId:principal.userId,tokenId:principal.tokenId,keyHash,requestHash,resourceId,status:200,expiresAt:new Date(now.getTime()+86400000)});
      await auditAgentWrite(tx, principal, name, resourceId);
      return {id:resourceId,replayed:false};
    });
    if (path === "recurrences") await materializeRecurrences(db,principal.userId,now);
    return agentJson({data:{id:result.id,recorded:true}},200,{"Idempotency-Replayed":String(result.replayed)});
  } catch (error) {
    return agentFailure(error instanceof DomainError ? new AgentError(409,"domain_conflict",error.message):error);
  }
}

export function handleResource(request: Request, path: string, id?: string) {
  return dispatchResource(getDatabase(), request, path, id);
}
