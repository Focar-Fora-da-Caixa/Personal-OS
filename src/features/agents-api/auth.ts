import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNull, lte, or } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { AgentError, READ_LIMIT, WRITE_LIMIT, tokenSettings } from "./domain";
import type { AgentPrincipal } from "./contracts";
type Database = MySql2Database<typeof s>;
export type AgentTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export const hashSecret = (value: string) => createHash("sha256").update(value).digest("hex");
const unauthorized = () => new AgentError(401, "unauthorized", "Token ausente, inválido, expirado ou revogado.");
export async function issueAgentToken(db: Database, userId: string, raw: unknown, now = new Date()) {
  const input = tokenSettings.parse(raw), token = `pepu_pat_${randomBytes(32).toString("base64url")}`, id = randomUUID(), expiresAt = new Date(now.getTime() + input.days * 86400000);
  await db.transaction(async tx => {
    const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(and(eq(s.user.id, userId), eq(s.user.emailVerified, true))).for("update"); if (!owner) throw unauthorized();
    await tx.delete(s.agentTokens).where(and(eq(s.agentTokens.userId, userId), or(lte(s.agentTokens.expiresAt, now), lte(s.agentTokens.revokedAt, new Date(now.getTime() - 7 * 86400000)))));
    const rows = await tx.select({ revokedAt: s.agentTokens.revokedAt }).from(s.agentTokens).where(eq(s.agentTokens.userId, userId));
    if (rows.filter(row => !row.revokedAt).length >= 10 || rows.length >= 100) throw new AgentError(409, "token_limit", "Revogue uma conexão ativa ou aguarde a limpeza das antigas para gerar outra.");
    await tx.insert(s.agentTokens).values({ id, userId, name: input.name, tokenHash: hashSecret(token), hint: token.slice(-4), canWrite: input.canWrite, canReadJournal: input.canReadJournal, canFinance: input.canFinance, expiresAt });
  });
  // The only raw-token response is this authenticated, one-time issuance.
  return { id, token, expires_at: expiresAt.toISOString() };
}
export async function authenticateAgent(db: Database, authorization: string | null, write: boolean, now = new Date()): Promise<AgentPrincipal> {
  const raw = authorization?.match(/^Bearer (pepu_pat_[A-Za-z0-9_-]{43})$/i)?.[1]; if (!raw) throw unauthorized();
  return db.transaction(async tx => {
    const [row] = await tx.select({ token: s.agentTokens }).from(s.agentTokens).innerJoin(s.user, eq(s.user.id, s.agentTokens.userId)).where(and(eq(s.agentTokens.tokenHash, hashSecret(raw)), isNull(s.agentTokens.revokedAt), gt(s.agentTokens.expiresAt, now), eq(s.user.emailVerified, true))).for("update");
    if (!row) throw unauthorized(); const token = row.token;
    if (write && !token.canWrite) throw new AgentError(403, "insufficient_scope", "Este token permite somente leitura.");
    const window = Math.floor(now.getTime() / 60000), read = window === token.rateWindow ? token.readCount : 0, written = window === token.rateWindow ? token.writeCount : 0;
    if ((write ? written : read) >= (write ? WRITE_LIMIT : READ_LIMIT)) throw new AgentError(429, "rate_limited", "Limite de chamadas deste token atingido.", 60 - Math.floor(now.getTime() / 1000) % 60);
    await tx.update(s.agentTokens).set({ rateWindow: window, readCount: read + (write ? 0 : 1), writeCount: written + (write ? 1 : 0), lastUsedAt: !token.lastUsedAt || now.getTime() - token.lastUsedAt.getTime() >= 300000 ? now : token.lastUsedAt }).where(eq(s.agentTokens.id, token.id));
    return { tokenId: token.id, userId: token.userId, canWrite: token.canWrite, canReadJournal: token.canReadJournal, canFinance: token.canFinance };
  });
}
export async function lockAgentWrite(tx: AgentTransaction, principal: AgentPrincipal, now = new Date()) {
  const [row] = await tx.select({ id: s.agentTokens.id, canWrite: s.agentTokens.canWrite }).from(s.agentTokens).innerJoin(s.user, eq(s.user.id, s.agentTokens.userId)).where(and(eq(s.agentTokens.id, principal.tokenId), eq(s.agentTokens.userId, principal.userId), isNull(s.agentTokens.revokedAt), gt(s.agentTokens.expiresAt, now), eq(s.user.emailVerified, true))).for("update");
  if (!row) throw unauthorized(); if (!row.canWrite) throw new AgentError(403, "insufficient_scope", "Este token permite somente leitura.");
}
export async function listAgentTokens(db: Database, userId: string) {
  return db.select({ id: s.agentTokens.id, name: s.agentTokens.name, hint: s.agentTokens.hint, canWrite: s.agentTokens.canWrite, canReadJournal: s.agentTokens.canReadJournal, canFinance: s.agentTokens.canFinance, createdAt: s.agentTokens.createdAt, lastUsedAt: s.agentTokens.lastUsedAt, expiresAt: s.agentTokens.expiresAt, revokedAt: s.agentTokens.revokedAt }).from(s.agentTokens).where(eq(s.agentTokens.userId, userId)).orderBy(desc(s.agentTokens.createdAt));
}
export async function revokeAgentToken(db: Database, userId: string, id: string, now = new Date()) {
  await db.update(s.agentTokens).set({ revokedAt: now }).where(and(eq(s.agentTokens.id, id), eq(s.agentTokens.userId, userId)));
}

export async function auditAgentWrite(tx: AgentTransaction, principal: AgentPrincipal, operation: string, resourceId: string) {
  const [token] = await tx.select({ name: s.agentTokens.name }).from(s.agentTokens).where(and(eq(s.agentTokens.id, principal.tokenId), eq(s.agentTokens.userId, principal.userId)));
  if (!token) throw unauthorized();
  await tx.insert(s.agentAudit).values({ id: randomUUID(), userId: principal.userId, connection: token.name, operation, resourceId });
}

export async function listAgentAudit(db: Database, userId: string) {
  return db.select().from(s.agentAudit).where(eq(s.agentAudit.userId, userId)).orderBy(desc(s.agentAudit.createdAt)).limit(50);
}
