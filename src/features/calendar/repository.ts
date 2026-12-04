import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import type { AppConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { credentialContext, digest, seal, sessionBinding, unseal } from "./crypto";
import { callbackUrl, googleProvider, hasCalendarScopes, invalidGrant, type Grant, type Provider } from "./provider";

export type Database = MySql2Database<typeof s>;
type Connection = typeof s.googleConnections.$inferSelect;
const reconnect = () => new DomainError("Reconecte o Google Calendar para continuar.");
const conflict = () => new DomainError("A conexão mudou. Recarregue a página e tente novamente.");
const transient = () => new DomainError("O Google Calendar está indisponível agora. Tente novamente em instantes.");
export async function connectionStatus(db: Database, userId: string) {
  const [row] = await db.select({ state: s.googleConnections.state, version: s.googleConnections.version }).from(s.googleConnections).where(eq(s.googleConnections.userId, userId));
  return row ?? { state: "disconnected" as const, version: 0 };
}
async function readConnection(db: Database, userId: string) {
  const [row] = await db.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)); return row;
}
export async function selectedCalendars(db: Database, userId: string) {
  return db.select({ calendarId: s.googleCalendarSelections.calendarId, title: s.googleCalendarSelections.title, color: s.googleCalendarSelections.color })
    .from(s.googleCalendarSelections).innerJoin(s.googleConnections, eq(s.googleConnections.id, s.googleCalendarSelections.connectionId)).where(eq(s.googleConnections.userId, userId));
}
export async function beginAuthorization(db: Database, config: AppConfig, userId: string, sessionId: string, email: string, provider: Provider = googleProvider) {
  const state = randomBytes(32).toString("base64url"), nonce = randomBytes(32).toString("base64url"), verifier = randomBytes(48).toString("base64url");
  await db.transaction(async tx => {
    await tx.insert(s.googleConnections).values({ id: randomUUID(), userId, scopes: [] }).onDuplicateKeyUpdate({ set: { userId } });
    const [connection] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
    const [identity] = await tx.select().from(s.account).where(and(eq(s.account.userId, userId), eq(s.account.providerId, "google")));
    const [session] = await tx.select().from(s.session).where(and(eq(s.session.userId, userId), eq(s.session.id, sessionId), gt(s.session.expiresAt, new Date())));
    if (!identity || !session) throw reconnect();
    await tx.delete(s.googleOAuthStates).where(and(eq(s.googleOAuthStates.userId, userId), lt(s.googleOAuthStates.expiresAt, new Date())));
    const states = await tx.select({ id: s.googleOAuthStates.id }).from(s.googleOAuthStates).where(eq(s.googleOAuthStates.userId, userId));
    if (states.length >= 5) throw new DomainError("Há autorizações em andamento. Aguarde dez minutos antes de tentar novamente.");
    const id = randomUUID();
    await tx.insert(s.googleOAuthStates).values({ id, userId, stateHash: digest(state), sessionHash: sessionBinding(config.BETTER_AUTH_SECRET, userId, sessionId),
      payload: seal(config.BETTER_AUTH_SECRET, id, JSON.stringify({ nonce, verifier, subject: identity.accountId, generation: connection.generation })), expiresAt: new Date(Date.now() + 600_000) });
  });
  try { return await provider.authorize(config, state, nonce, verifier, email); }
  catch {
    await db.delete(s.googleOAuthStates).where(and(eq(s.googleOAuthStates.userId, userId), eq(s.googleOAuthStates.stateHash, digest(state))));
    throw transient();
  }
}
export async function finishAuthorization(db: Database, config: AppConfig, userId: string, sessionId: string, email: string, query: URLSearchParams, provider: Provider = googleProvider) {
  const states = query.getAll("state");
  if (states.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(states[0])) throw reconnect();
  const state = states[0];
  const pending = await db.transaction(async tx => {
    const [row] = await tx.select().from(s.googleOAuthStates).where(and(eq(s.googleOAuthStates.userId, userId), eq(s.googleOAuthStates.stateHash, digest(state)))).for("update");
    if (!row || row.expiresAt <= new Date() || row.sessionHash !== sessionBinding(config.BETTER_AUTH_SECRET, userId, sessionId)) throw reconnect();
    await tx.delete(s.googleOAuthStates).where(eq(s.googleOAuthStates.id, row.id));
    return JSON.parse(unseal(config.BETTER_AUTH_SECRET, row.id, row.payload)) as { nonce: string; verifier: string; subject: string; generation: number };
  });
  if (query.has("error")) return "denied";
  const url = new URL(callbackUrl(config)); url.search = query.toString();
  const grant = await provider.exchange(config, url, state, pending.nonce, pending.verifier);
  if (!grant.subject || grant.subject !== pending.subject || !grant.emailVerified || grant.email?.toLowerCase() !== email.toLowerCase() || !hasCalendarScopes(grant.scopes ?? []) || grant.expiresIn <= 0) throw reconnect();
  await db.transaction(async tx => {
    const [connection] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
    const [session] = await tx.select().from(s.session).where(and(eq(s.session.id, sessionId), eq(s.session.userId, userId), gt(s.session.expiresAt, new Date()))).for("update");
    if (!connection || !session || connection.generation !== pending.generation) throw conflict();
    let refresh = grant.refreshToken;
    if (!refresh && connection.subject === grant.subject && connection.refreshToken && (!connection.refreshExpiresAt || connection.refreshExpiresAt > new Date())) {
      refresh = unseal(config.BETTER_AUTH_SECRET, credentialContext(userId, connection.id, connection.generation, "refresh"), connection.refreshToken);
    }
    if (!refresh) throw reconnect();
    const generation = connection.generation + 1;
    await tx.update(s.googleConnections).set({ ...encryptedGrant(config, connection, generation, { ...grant, refreshToken: refresh }), subject: grant.subject, state: "active", generation,
      version: connection.version + 1, scopes: grant.scopes!, lease: null, leaseUntil: null,
      refreshExpiresAt: grant.refreshExpiresIn ? new Date(Date.now() + grant.refreshExpiresIn * 1000) : grant.refreshToken ? null : connection.refreshExpiresAt }).where(eq(s.googleConnections.id, connection.id));
    await tx.delete(s.googleOAuthStates).where(eq(s.googleOAuthStates.userId, userId));
  });
  return "connected";
}
function encryptedGrant(config: AppConfig, row: Connection, generation: number, grant: Grant) {
  return { accessToken: seal(config.BETTER_AUTH_SECRET, credentialContext(row.userId, row.id, generation, "access"), grant.accessToken),
    ...(grant.refreshToken ? { refreshToken: seal(config.BETTER_AUTH_SECRET, credentialContext(row.userId, row.id, generation, "refresh"), grant.refreshToken) } : {}),
    expiresAt: new Date(Date.now() + grant.expiresIn * 1000) };
}
export async function disconnectCalendar(db: Database, userId: string) {
  await db.transaction(async tx => {
    const [row] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
    if (row) {
      await tx.update(s.googleConnections).set({ state: "disconnected", subject: null, accessToken: null, refreshToken: null, expiresAt: null, refreshExpiresAt: null,
        scopes: [], lease: null, leaseUntil: null, generation: row.generation + 1, version: row.version + 1 }).where(eq(s.googleConnections.id, row.id));
      await tx.delete(s.googleCalendarSelections).where(eq(s.googleCalendarSelections.connectionId, row.id));
    }
    await tx.delete(s.googleOAuthStates).where(eq(s.googleOAuthStates.userId, userId));
  });
}
async function expireGrant(db: Database, row: Connection, expectedLease?: string) {
  await db.update(s.googleConnections).set({ state: "needs_reauth", accessToken: null, refreshToken: null, expiresAt: null, refreshExpiresAt: null, lease: null, leaseUntil: null,
    generation: sql`${s.googleConnections.generation} + 1`, version: sql`${s.googleConnections.version} + 1` })
    .where(and(eq(s.googleConnections.id, row.id), eq(s.googleConnections.generation, row.generation), expectedLease ? eq(s.googleConnections.lease, expectedLease) : undefined));
}
export async function calendarToken(db: Database, config: AppConfig, userId: string, provider: Provider = googleProvider) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const claim = await db.transaction(async tx => {
      const [row] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
      if (!row || row.state !== "active" || !hasCalendarScopes(row.scopes)) throw reconnect();
      if (row.accessToken && row.expiresAt && row.expiresAt.getTime() > Date.now() + 60_000) return { row, ready: true };
      if (row.leaseUntil && row.leaseUntil > new Date()) return null;
      const lease = randomUUID();
      await tx.update(s.googleConnections).set({ lease, leaseUntil: new Date(Date.now() + 30_000) }).where(eq(s.googleConnections.id, row.id));
      return { row: { ...row, lease }, ready: false };
    });
    if (!claim) { await new Promise(resolve => setTimeout(resolve, 250)); continue; }
    const { row, ready } = claim;
    try {
      const decode = async (purpose: string, value: string) => {
        try { return unseal(config.BETTER_AUTH_SECRET, credentialContext(userId, row.id, row.generation, purpose), value); }
        catch { await expireGrant(db, row, ready ? undefined : row.lease!); throw reconnect(); }
      };
      if (ready) return { token: await decode("access", row.accessToken!), generation: row.generation, version: row.version };
      if (!row.refreshToken || (row.refreshExpiresAt && row.refreshExpiresAt <= new Date())) { await expireGrant(db, row, ready ? undefined : row.lease!); throw reconnect(); }
      const grant = await provider.refresh(config, await decode("refresh", row.refreshToken));
      if (grant.expiresIn <= 0 || (grant.scopes && !hasCalendarScopes(grant.scopes)) || (grant.subject && grant.subject !== row.subject)) { await expireGrant(db, row, ready ? undefined : row.lease!); throw reconnect(); }
      const [result] = await db.update(s.googleConnections).set({ ...encryptedGrant(config, row, row.generation, grant), scopes: grant.scopes ?? row.scopes,
        ...(grant.refreshExpiresIn ? { refreshExpiresAt: new Date(Date.now() + grant.refreshExpiresIn * 1000) } : {}), lease: null, leaseUntil: null })
        .where(and(eq(s.googleConnections.id, row.id), eq(s.googleConnections.generation, row.generation), eq(s.googleConnections.lease, row.lease!)));
      if (result.affectedRows !== 1) throw conflict();
      return { token: grant.accessToken, generation: row.generation, version: row.version };
    } catch (error) {
      if (invalidGrant(error)) await expireGrant(db, row, ready ? undefined : row.lease!);
      else if (!ready) await db.update(s.googleConnections).set({ lease: null, leaseUntil: null }).where(and(eq(s.googleConnections.id, row.id), eq(s.googleConnections.generation, row.generation), eq(s.googleConnections.lease, row.lease!)));
      throw error instanceof DomainError ? error : invalidGrant(error) ? reconnect() : transient();
    }
  }
  throw transient();
}
export async function invalidateAccess(db: Database, userId: string, generation: number) {
  await db.update(s.googleConnections).set({ expiresAt: new Date(0) }).where(and(eq(s.googleConnections.userId, userId), eq(s.googleConnections.generation, generation)));
}
export async function rejectAccess(db: Database, userId: string, generation: number) {
  const row = await readConnection(db, userId); if (row?.generation === generation) await expireGrant(db, row);
}
export async function assertConnection(db: Database, userId: string, generation: number, version?: number) {
  const [row] = await db.select({ state: s.googleConnections.state, generation: s.googleConnections.generation, version: s.googleConnections.version }).from(s.googleConnections).where(eq(s.googleConnections.userId, userId));
  if (!row || row.state !== "active" || row.generation !== generation || (version !== undefined && row.version !== version)) throw conflict();
}
export async function saveSelections(db: Database, userId: string, generation: number, version: number, calendars: { calendarId: string; title: string; color: string | null }[]) {
  if (calendars.length > 5 || new Set(calendars.map(c => c.calendarId)).size !== calendars.length) throw new DomainError("Escolha até cinco calendários.");
  await db.transaction(async tx => {
    const [row] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
    if (!row || row.state !== "active" || row.generation !== generation || row.version !== version) throw conflict();
    await tx.delete(s.googleCalendarSelections).where(eq(s.googleCalendarSelections.connectionId, row.id));
    if (calendars.length) await tx.insert(s.googleCalendarSelections).values(calendars.map(c => ({ connectionId: row.id, calendarKey: digest(c.calendarId), ...c })));
    await tx.update(s.googleConnections).set({ version: row.version + 1 }).where(eq(s.googleConnections.id, row.id));
  });
}
