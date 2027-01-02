import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull, lte } from "drizzle-orm";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { writeCapturedTask, writeTaskUpdate } from "@/features/daily/repository";
import { DomainError } from "@/lib/domain-error";
import { hashSecret, lockAgentWrite, auditAgentWrite } from "./auth";
import { AgentError, createTaskInput, inboxInput, patchTaskInput, resolveAgentTiming } from "./domain";
import { agentSettings, missingTask, readAgentTask, type AgentDatabase } from "./tasks";
import type { AgentPrincipal, TaskResponse } from "./contracts";
type Command = { operation: "create"; input: z.infer<typeof createTaskInput> } | { operation: "inbox"; input: z.infer<typeof inboxInput> } | { operation: "patch"; id: string; input: z.infer<typeof patchTaskInput> };
export async function executeAgentCommand(db: AgentDatabase, principal: AgentPrincipal, key: string, command: Command, now = new Date()) {
  const keyHash = hashSecret(key), requestHash = hashSecret(JSON.stringify(command));
  return db.transaction(async tx => {
    await lockAgentWrite(tx, principal, now);
    const { timezone } = await agentSettings(tx, principal.userId);
    const [cached] = await tx.select().from(s.agentRequests).where(and(eq(s.agentRequests.tokenId, principal.tokenId), eq(s.agentRequests.keyHash, keyHash)));
    if (cached && cached.expiresAt > now) { if (cached.requestHash !== requestHash) throw new AgentError(409, "idempotency_conflict", "Esta Idempotency-Key já foi usada com outro comando."); return { body: { data: await readAgentTask(tx, principal.userId, cached.resourceId, timezone, true) }, status: cached.status, replayed: true }; }
    await tx.delete(s.agentRequests).where(and(eq(s.agentRequests.tokenId, principal.tokenId), lte(s.agentRequests.expiresAt, now)));
    const requests = await tx.select({ id: s.agentRequests.id }).from(s.agentRequests).where(eq(s.agentRequests.tokenId, principal.tokenId)).limit(1000);
    if (requests.length >= 1000) throw new AgentError(429, "idempotency_limit", "Limite de comandos por token nas últimas 24 horas atingido.", 3600);
    let id: string;
    if (command.operation === "patch") {
      const [current] = await tx.select().from(s.tasks).where(and(eq(s.tasks.userId, principal.userId), eq(s.tasks.id, command.id), isNull(s.tasks.archivedAt))).for("update");
      if (!current) throw missingTask();
      if (current.version !== command.input.expected_version) throw new AgentError(409, "version_conflict", "A tarefa mudou. Consulte a versão atual antes de editar.");
      const timing = resolveAgentTiming(command.input, timezone, current), requested = command.input.status;
      let status = current.status;
      if (requested === "done") status = "done";
      else if (requested === "open" && ["done", "canceled"].includes(current.status)) status = timing.scheduledDate ? "todo" : "inbox";
      await writeTaskUpdate(tx, principal.userId, { id: current.id, expectedVersion: current.version, title: command.input.title ?? current.title, description: command.input.notes ?? current.description ?? "", ...timing, status, archive: command.input.archived ? "yes" : "no" });
      id = current.id;
    } else {
      if (command.operation === "inbox") {
        const text = command.input.text; id = await writeCapturedTask(tx, principal.userId, { title: text.slice(0, 240).replace(/[\uD800-\uDBFF]$/, ""), description: text.length > 240 ? text : "", scheduledDate: null });
      } else {
        const input = command.input;
        // Foreign or unavailable references use the same 404 contract.
        if (input.area_id) { const [row] = await tx.select({ id: s.areas.id }).from(s.areas).where(and(eq(s.areas.userId, principal.userId), eq(s.areas.id, input.area_id), isNull(s.areas.archivedAt))); if (!row) throw new AgentError(404, "not_found", "Área não encontrada."); }
        if (input.project_id) { const [row] = await tx.select({ id: s.projects.id }).from(s.projects).where(and(eq(s.projects.userId, principal.userId), eq(s.projects.id, input.project_id), isNull(s.projects.archivedAt))); if (!row) throw new AgentError(404, "not_found", "Projeto não encontrado."); }
        if (input.goal_id) { const [row] = await tx.select({ id: s.goals.id }).from(s.goals).where(and(eq(s.goals.userId, principal.userId), eq(s.goals.id, input.goal_id), isNull(s.goals.archivedAt))); if (!row) throw new AgentError(404, "not_found", "Meta não encontrada."); }
        try { id = await writeCapturedTask(tx, principal.userId, { title: input.title, description: input.notes ?? "", ...resolveAgentTiming(input, timezone), areaId: input.area_id, projectId: input.project_id, goalId: input.goal_id }); }
        catch (error) { if (error instanceof DomainError) throw new AgentError(400, "invalid_input", "Confira os vínculos e o horário da tarefa."); throw error; }
      }
    }
    const body: TaskResponse = { data: await readAgentTask(tx, principal.userId, id, timezone, true) }, status = command.operation === "patch" ? 200 : 201;
    await tx.insert(s.agentRequests).values({ id: randomUUID(), userId: principal.userId, tokenId: principal.tokenId, keyHash, requestHash, resourceId: id, status, expiresAt: new Date(now.getTime() + 86400000) });
      await auditAgentWrite(tx, principal, command.operation, id);
    return { body, status, replayed: false };
  });
}
