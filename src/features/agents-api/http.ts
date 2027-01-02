import "server-only";
import { getDatabase } from "@/lib/db/client";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import * as s from "@/lib/db/schema";
import { authenticateAgent } from "./auth";
import { AgentError, MAX_BODY_BYTES, createTaskInput, patchTaskInput, inboxInput, idempotencyKey } from "./domain";
import { executeAgentCommand } from "./commands";
import { readToday } from "./digest";
import { agentSettings, listAgentTasks, readAgentTask, type AgentDatabase } from "./tasks";
const headers = { "Cache-Control": "private, no-store", Vary: "Authorization, Cookie" };
export function agentJson(body: unknown, status = 200, extra: Record<string, string> = {}) { return Response.json(body, { status, headers: { ...headers, ...extra } }); }
export function agentFailure(error: unknown, requestId = randomUUID()) {
  const failure = error instanceof AgentError ? error : error instanceof z.ZodError ? new AgentError(400, "invalid_input", "Confira os campos e os filtros conforme o contrato da API.") : new AgentError(500, "internal_error", "Não foi possível concluir a operação.");
  return agentJson({ error: { code: failure.code, message: failure.message } }, failure.status, { "X-Request-ID": requestId, ...(failure.retryAfter ? { "Retry-After": String(failure.retryAfter) } : {}), ...(failure.status === 401 ? { "WWW-Authenticate": "Bearer" } : {}) });
}
export async function readAgentBody(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") throw new AgentError(415, "unsupported_media_type", "Envie application/json.");
  const reader = request.body?.getReader(); if (!reader) throw new AgentError(400, "invalid_json", "Envie um corpo JSON.");
  const chunks: Uint8Array[] = []; let length = 0;
  try { for (;;) { const result = await reader.read(); if (result.done) break; length += result.value.length; if (length > MAX_BODY_BYTES) throw new AgentError(413, "payload_too_large", "O corpo excede 64 KiB."); chunks.push(result.value); } }
  finally { await reader.cancel(); }
  const bytes = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)) as unknown; } catch { throw new AgentError(400, "invalid_json", "JSON inválido."); }
}
export type AgentOperation = "me" | "today" | "list" | "get" | "create" | "patch" | "inbox";
export async function dispatchAgentRequest(db: AgentDatabase, request: Request, operation: AgentOperation, id?: string, now = new Date()) {
  const requestId = randomUUID(), write = ["create", "patch", "inbox"].includes(operation);
  try {
    const principal = await authenticateAgent(db, request.headers.get("authorization"), write, now), settings = await agentSettings(db, principal.userId);
    if (operation === "me") {
      const [user] = await db.select({ id: s.user.id, name: s.user.name, createdAt: s.user.createdAt, updatedAt: s.user.updatedAt }).from(s.user).where(eq(s.user.id, principal.userId));
      return agentJson({ data: { id: user.id, name: user.name, timezone: settings.timezone, created_at: user.createdAt.toISOString(), updated_at: user.updatedAt.toISOString(), scopes: ["read", ...(principal.canWrite ? ["write"] : []), ...(principal.canReadJournal ? ["journal"] : []), ...(principal.canFinance ? ["finance"] : [])], philosophy: "Direção → planejamento → execução → revisão. O assistente não marca execução ou planejamento por inferência.", capabilities: { phase: 2, reads: ["me", "today", "tasks", "guide", "habits", "plans", "areas", "goals", "projects", "identity", "day-script", "recurrences", "search", ...(principal.canReadJournal ? ["journal", "reviews"] : []), ...(principal.canFinance ? ["finance"] : [])], writes: principal.canWrite ? ["tasks", "inbox", "guide", "habits", "plans", "areas", "goals", "projects", "identity", "day-script", "recurrences", ...(principal.canReadJournal ? ["close", "journal", "reviews"] : []), ...(principal.canFinance ? ["finance"] : [])] : [], deletes: false, webhooks: false, mcp: false } } }, 200, { "X-Request-ID": requestId });
    }
    if (operation === "today") return agentJson(await db.transaction(tx => readToday(tx, principal.userId, settings.timezone, settings.weekStartsOn, now), { isolationLevel: "repeatable read", accessMode: "read only" }), 200, { "X-Request-ID": requestId });
    if (operation === "list") { const params = new URL(request.url).searchParams; if (new Set(params.keys()).size !== [...params.keys()].length) throw new AgentError(400, "invalid_input", "Não repita filtros."); return agentJson(await listAgentTasks(db, principal.userId, Object.fromEntries(params), settings.timezone), 200, { "X-Request-ID": requestId }); }
    if (operation === "get" || operation === "patch") { if (!z.uuid().safeParse(id).success) throw new AgentError(404, "not_found", "Tarefa não encontrada."); }
    if (operation === "get") return agentJson({ data: await readAgentTask(db, principal.userId, id!, settings.timezone) }, 200, { "X-Request-ID": requestId });
    const key = idempotencyKey(request.headers.get("idempotency-key")), raw = await readAgentBody(request);
    const command = operation === "create" ? { operation: "create" as const, input: createTaskInput.parse(raw) } : operation === "patch" ? { operation: "patch" as const, id: id!, input: patchTaskInput.parse(raw) } : { operation: "inbox" as const, input: inboxInput.parse(raw) };
    const result = await executeAgentCommand(db, principal, key, command, now);
    return agentJson(result.body, result.status, { "X-Request-ID": requestId, "Idempotency-Replayed": String(result.replayed) });
  } catch (error) { return agentFailure(error, requestId); }
}
export function unsupportedAgentMethod(allow: string) { return agentJson({ error: { code: "method_not_allowed", message: "Método não disponível nesta rota." } }, 405, { Allow: allow }); }

export async function handleAgentEndpoint(request: Request, operation: AgentOperation, id?: string) {
  try { return await dispatchAgentRequest(getDatabase(), request, operation, id); } catch (error) { return agentFailure(error); }
}
