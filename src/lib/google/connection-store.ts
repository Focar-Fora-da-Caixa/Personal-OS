import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import type { AppConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { credentialContext, digest, seal, sessionBinding, unseal } from "@/features/calendar/crypto";
import { invalidGrant, type Grant, type Provider } from "@/features/calendar/provider";

export type Database = MySql2Database<typeof s>;
type Connection = typeof s.googleConnections.$inferSelect;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
export function createGoogleConnectionStore(options: {
  connections: typeof s.googleConnections | typeof s.googleSheetsConnections;
  states: typeof s.googleOAuthStates | typeof s.googleSheetsOAuthStates;
  provider: Provider; callbackUrl: (config: AppConfig) => string; hasScopes: (scopes: string[]) => boolean;
  label: string; namespace?: string; returnPaths?: readonly string[]; onDisconnect?: (tx: Tx, connectionId: string) => Promise<void>;
}) {
const { connections, states: statesTable, provider: defaultProvider, callbackUrl, hasScopes: hasRequiredScopes } = options;
const aad = (user: string, id: string, generation: number, purpose: string) => credentialContext(user, id, generation, options.namespace ? `${options.namespace}:${purpose}` : purpose);
const stateContext = (id: string) => options.namespace ? `${options.namespace}:${id}` : id;
const binding = (secret: string, user: string, session: string) => sessionBinding(secret, user, options.namespace ? `${options.namespace}:${session}` : session);
const reconnect = () => new DomainError(`Reconecte o ${options.label} para continuar.`);
const conflict = () => new DomainError("A conexão mudou. Recarregue a página e tente novamente.");
const transient = () => new DomainError(`${options.label} está indisponível agora. Tente novamente em instantes.`);
async function connectionStatus(db: Database, userId: string) {
  const [row] = await db.select({ state: connections.state, version: connections.version }).from(connections).where(eq(connections.userId, userId));
  return row ?? { state: "disconnected" as const, version: 0 };
}
async function readConnection(db: Database, userId: string) {
  const [row] = await db.select().from(connections).where(eq(connections.userId, userId)); return row;
}
async function beginAuthorization(db: Database, config: AppConfig, userId: string, sessionId: string, email: string, provider: Provider = defaultProvider, returnTo?: string) {
  if (returnTo && !options.returnPaths?.includes(returnTo)) throw conflict();
  const state = randomBytes(32).toString("base64url"), nonce = randomBytes(32).toString("base64url"), verifier = randomBytes(48).toString("base64url");
  await db.transaction(async tx => {
    await tx.insert(connections).values({ id: randomUUID(), userId, scopes: [] }).onDuplicateKeyUpdate({ set: { userId } });
    const [connection] = await tx.select().from(connections).where(eq(connections.userId, userId)).for("update");
    const [identity] = await tx.select().from(s.account).where(and(eq(s.account.userId, userId), eq(s.account.providerId, "google")));
    const [session] = await tx.select().from(s.session).where(and(eq(s.session.userId, userId), eq(s.session.id, sessionId), gt(s.session.expiresAt, new Date())));
    if (!identity || !session) throw reconnect();
    await tx.delete(statesTable).where(and(eq(statesTable.userId, userId), lt(statesTable.expiresAt, new Date())));
    const states = await tx.select({ id: statesTable.id }).from(statesTable).where(eq(statesTable.userId, userId));
    if (states.length >= 5) throw new DomainError("Há autorizações em andamento. Aguarde dez minutos antes de tentar novamente.");
    const id = randomUUID();
    await tx.insert(statesTable).values({ id, userId, stateHash: digest(state), sessionHash: binding(config.BETTER_AUTH_SECRET, userId, sessionId),
      payload: seal(config.BETTER_AUTH_SECRET, stateContext(id), JSON.stringify({ nonce, verifier, subject: identity.accountId, generation: connection.generation, returnTo })), expiresAt: new Date(Date.now() + 600_000) });
  });
  try { return await provider.authorize(config, state, nonce, verifier, email); }
  catch {
    await db.delete(statesTable).where(and(eq(statesTable.userId, userId), eq(statesTable.stateHash, digest(state))));
    throw transient();
  }
}
async function finishAuthorizationWithReturn(db: Database, config: AppConfig, userId: string, sessionId: string, email: string, query: URLSearchParams, provider: Provider = defaultProvider) {
  const states = query.getAll("state");
  if (states.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(states[0])) throw reconnect();
  const state = states[0];
  const pending = await db.transaction(async tx => {
    const [row] = await tx.select().from(statesTable).where(and(eq(statesTable.userId, userId), eq(statesTable.stateHash, digest(state)))).for("update");
    if (!row || row.expiresAt <= new Date() || row.sessionHash !== binding(config.BETTER_AUTH_SECRET, userId, sessionId)) throw reconnect();
    await tx.delete(statesTable).where(eq(statesTable.id, row.id));
    return JSON.parse(unseal(config.BETTER_AUTH_SECRET, stateContext(row.id), row.payload)) as { nonce: string; verifier: string; subject: string; generation: number; returnTo?: string };
  });
  const returnTo = pending.returnTo && options.returnPaths?.includes(pending.returnTo) ? pending.returnTo : undefined;
  if (query.has("error")) return { status: "denied", returnTo };
  const url = new URL(callbackUrl(config)); url.search = query.toString();
  const grant = await provider.exchange(config, url, state, pending.nonce, pending.verifier);
  if (!grant.subject || grant.subject !== pending.subject || !grant.emailVerified || grant.email?.toLowerCase() !== email.toLowerCase() || !hasRequiredScopes(grant.scopes ?? []) || grant.expiresIn <= 0) throw reconnect();
  await db.transaction(async tx => {
    const [connection] = await tx.select().from(connections).where(eq(connections.userId, userId)).for("update");
    const [session] = await tx.select().from(s.session).where(and(eq(s.session.id, sessionId), eq(s.session.userId, userId), gt(s.session.expiresAt, new Date()))).for("update");
    if (!connection || !session || connection.generation !== pending.generation) throw conflict();
    let refresh = grant.refreshToken;
    if (!refresh && connection.subject === grant.subject && connection.refreshToken && (!connection.refreshExpiresAt || connection.refreshExpiresAt > new Date())) {
      refresh = unseal(config.BETTER_AUTH_SECRET, aad(userId, connection.id, connection.generation, "refresh"), connection.refreshToken);
    }
    if (!refresh) throw reconnect();
    const generation = connection.generation + 1;
    await tx.update(connections).set({ ...encryptedGrant(config, connection, generation, { ...grant, refreshToken: refresh }), subject: grant.subject, state: "active", generation,
      version: connection.version + 1, scopes: grant.scopes!, lease: null, leaseUntil: null,
      refreshExpiresAt: grant.refreshExpiresIn ? new Date(Date.now() + grant.refreshExpiresIn * 1000) : grant.refreshToken ? null : connection.refreshExpiresAt }).where(eq(connections.id, connection.id));
    await tx.delete(statesTable).where(eq(statesTable.userId, userId));
  });
  return { status: "connected", returnTo };
}
async function finishAuthorization(...args: Parameters<typeof finishAuthorizationWithReturn>) { return (await finishAuthorizationWithReturn(...args)).status; }
function encryptedGrant(config: AppConfig, row: Connection, generation: number, grant: Grant) {
  return { accessToken: seal(config.BETTER_AUTH_SECRET, aad(row.userId, row.id, generation, "access"), grant.accessToken),
    ...(grant.refreshToken ? { refreshToken: seal(config.BETTER_AUTH_SECRET, aad(row.userId, row.id, generation, "refresh"), grant.refreshToken) } : {}),
    expiresAt: new Date(Date.now() + grant.expiresIn * 1000) };
}
async function disconnect(db: Database, userId: string) {
  await db.transaction(async tx => {
    const [row] = await tx.select().from(connections).where(eq(connections.userId, userId)).for("update");
    if (row) {
      await tx.update(connections).set({ state: "disconnected", subject: null, accessToken: null, refreshToken: null, expiresAt: null, refreshExpiresAt: null,
        scopes: [], lease: null, leaseUntil: null, generation: row.generation + 1, version: row.version + 1 }).where(eq(connections.id, row.id));
      await options.onDisconnect?.(tx, row.id);
    }
    await tx.delete(statesTable).where(eq(statesTable.userId, userId));
  });
}
async function expireGrant(db: Database, row: Connection, expectedLease?: string) {
  await db.update(connections).set({ state: "needs_reauth", accessToken: null, refreshToken: null, expiresAt: null, refreshExpiresAt: null, lease: null, leaseUntil: null,
    generation: sql`${connections.generation} + 1`, version: sql`${connections.version} + 1` })
    .where(and(eq(connections.id, row.id), eq(connections.generation, row.generation), expectedLease ? eq(connections.lease, expectedLease) : undefined));
}
async function token(db: Database, config: AppConfig, userId: string, provider: Provider = defaultProvider) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const claim = await db.transaction(async tx => {
      const [row] = await tx.select().from(connections).where(eq(connections.userId, userId)).for("update");
      if (!row || row.state !== "active" || !hasRequiredScopes(row.scopes)) throw reconnect();
      if (row.accessToken && row.expiresAt && row.expiresAt.getTime() > Date.now() + 60_000) return { row, ready: true };
      if (row.leaseUntil && row.leaseUntil > new Date()) return null;
      const lease = randomUUID();
      await tx.update(connections).set({ lease, leaseUntil: new Date(Date.now() + 30_000) }).where(eq(connections.id, row.id));
      return { row: { ...row, lease }, ready: false };
    });
    if (!claim) { await new Promise(resolve => setTimeout(resolve, 250)); continue; }
    const { row, ready } = claim;
    try {
      const decode = async (purpose: string, value: string) => {
        try { return unseal(config.BETTER_AUTH_SECRET, aad(userId, row.id, row.generation, purpose), value); }
        catch { await expireGrant(db, row, ready ? undefined : row.lease!); throw reconnect(); }
      };
      if (ready) return { token: await decode("access", row.accessToken!), generation: row.generation, version: row.version };
      if (!row.refreshToken || (row.refreshExpiresAt && row.refreshExpiresAt <= new Date())) { await expireGrant(db, row, ready ? undefined : row.lease!); throw reconnect(); }
      const grant = await provider.refresh(config, await decode("refresh", row.refreshToken));
      if (grant.expiresIn <= 0 || (grant.scopes && !hasRequiredScopes(grant.scopes)) || (grant.subject && grant.subject !== row.subject)) { await expireGrant(db, row, ready ? undefined : row.lease!); throw reconnect(); }
      const [result] = await db.update(connections).set({ ...encryptedGrant(config, row, row.generation, grant), scopes: grant.scopes ?? row.scopes,
        ...(grant.refreshExpiresIn ? { refreshExpiresAt: new Date(Date.now() + grant.refreshExpiresIn * 1000) } : {}), lease: null, leaseUntil: null })
        .where(and(eq(connections.id, row.id), eq(connections.generation, row.generation), eq(connections.lease, row.lease!)));
      if (result.affectedRows !== 1) throw conflict();
      return { token: grant.accessToken, generation: row.generation, version: row.version };
    } catch (error) {
      if (invalidGrant(error)) await expireGrant(db, row, ready ? undefined : row.lease!);
      else if (!ready) await db.update(connections).set({ lease: null, leaseUntil: null }).where(and(eq(connections.id, row.id), eq(connections.generation, row.generation), eq(connections.lease, row.lease!)));
      throw error instanceof DomainError ? error : invalidGrant(error) ? reconnect() : transient();
    }
  }
  throw transient();
}
async function invalidateAccess(db: Database, userId: string, generation: number) {
  await db.update(connections).set({ expiresAt: new Date(0) }).where(and(eq(connections.userId, userId), eq(connections.generation, generation)));
}
async function rejectAccess(db: Database, userId: string, generation: number) {
  const row = await readConnection(db, userId); if (row?.generation === generation) await expireGrant(db, row);
}
async function assertConnection(db: Database, userId: string, generation: number, version?: number) {
  const [row] = await db.select({ state: connections.state, generation: connections.generation, version: connections.version }).from(connections).where(eq(connections.userId, userId));
  if (!row || row.state !== "active" || row.generation !== generation || (version !== undefined && row.version !== version)) throw conflict();
}

return { connectionStatus, beginAuthorization, finishAuthorization, finishAuthorizationWithReturn, disconnect, token, invalidateAccess, rejectAccess, assertConnection };
}
