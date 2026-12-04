import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import type { Database } from "../repository";
import { credentialContext, digest, seal, unseal } from "../crypto";
import { icloudProvider, ICloudError, type ICloudCredentials, type ICloudProvider } from "./provider";
import { z } from "zod";

const conflict = () => new DomainError("A conexão iCloud mudou. Recarregue a página para continuar.");
const reconnect = () => new DomainError("Reconecte o iCloud com uma senha específica do app.");
export const icloudMessage = (error: unknown) => error instanceof DomainError ? error.message : error instanceof ICloudError && error.kind === "credentials" ? "A Apple recusou o acesso. Confira o email e a senha específica do app." : error instanceof ICloudError && error.kind === "limit" ? "A consulta iCloud excedeu o limite. Tente novamente ou abra a agenda da Apple." : "Não foi possível consultar o iCloud agora. Tente novamente em instantes.";
const context = (userId: string, id: string, generation: number) => credentialContext(userId, id, generation, "icloud:credentials");
export async function icloudStatus(db: Database, userId: string) {
  const [row] = await db.select({ state: s.icloudConnections.state, version: s.icloudConnections.version, email: s.icloudConnections.email }).from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId));
  return row ?? { state: "disconnected" as const, version: 0, email: null };
}
export async function icloudSelections(db: Database, userId: string) {
  return db.select({ calendarId: s.icloudCalendarSelections.calendarId, title: s.icloudCalendarSelections.title, color: s.icloudCalendarSelections.color })
    .from(s.icloudCalendarSelections).innerJoin(s.icloudConnections, eq(s.icloudConnections.id, s.icloudCalendarSelections.connectionId)).where(eq(s.icloudConnections.userId, userId));
}
export async function connectICloud(db: Database, secret: string, userId: string, email: string, password: string, expectedVersion: number, provider: ICloudProvider = icloudProvider) {
  const claim = await db.transaction(async tx => {
    await tx.insert(s.icloudConnections).values({ id: randomUUID(), userId }).onDuplicateKeyUpdate({ set: { userId } });
    const [row] = await tx.select().from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId)).for("update");
    if (row.version !== expectedVersion) throw conflict();
    if (row.attemptedAt && row.attemptedAt.getTime() > Date.now() - 15_000) throw new DomainError("Aguarde alguns segundos antes de tentar conectar novamente.");
    await tx.update(s.icloudConnections).set({ version: row.version + 1, attemptedAt: new Date() }).where(eq(s.icloudConnections.id, row.id));
    return { ...row, version: row.version + 1 };
  });
  let credentials: ICloudCredentials;
  try { credentials = (await provider.connect(email, password)).credentials; }
  catch (e) { throw new DomainError(icloudMessage(e)); }
  await db.transaction(async tx => {
    const [row] = await tx.select().from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId)).for("update");
    if (!row || row.id !== claim.id || row.version !== claim.version) throw conflict();
    const generation = row.generation + 1;
    await tx.update(s.icloudConnections).set({ state: "active", email, generation, version: row.version + 1,
      credentials: seal(secret, context(userId, row.id, generation), JSON.stringify(credentials)) }).where(eq(s.icloudConnections.id, row.id));
    // A different Apple account must never inherit the previous selection.
    await tx.delete(s.icloudCalendarSelections).where(eq(s.icloudCalendarSelections.connectionId, row.id));
  });
}
export async function disconnectICloud(db: Database, userId: string) {
  await db.transaction(async tx => {
    await tx.insert(s.icloudConnections).values({ id: randomUUID(), userId }).onDuplicateKeyUpdate({ set: { userId } });
    const [row] = await tx.select().from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId)).for("update");
    await tx.update(s.icloudConnections).set({ state: "disconnected", email: null, credentials: null, generation: row.generation + 1, version: row.version + 1 }).where(eq(s.icloudConnections.id, row.id));
    await tx.delete(s.icloudCalendarSelections).where(eq(s.icloudCalendarSelections.connectionId, row.id));
  });
}
export async function icloudRead<T>(db: Database, secret: string, userId: string, read: (credentials: ICloudCredentials) => Promise<T>) {
  const [row] = await db.select().from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId));
  if (!row || row.state !== "active" || !row.credentials) throw reconnect();
  const expire = () => db.update(s.icloudConnections).set({ state: "needs_reauth", credentials: null, generation: row.generation + 1, version: row.version + 1 }).where(and(eq(s.icloudConnections.id, row.id), eq(s.icloudConnections.generation, row.generation), eq(s.icloudConnections.version, row.version)));
  let credentials: ICloudCredentials;
  try { credentials = z.object({ email: z.email(), password: z.string().min(1), homeUrl: z.url() }).parse(JSON.parse(unseal(secret, context(userId, row.id, row.generation), row.credentials))); }
  catch { await expire(); throw reconnect(); }
  try {
    const data = await read(credentials);
    const current = await icloudStatus(db, userId);
    if (current.state !== "active" || current.version !== row.version) throw conflict();
    return { data, generation: row.generation, version: row.version };
  } catch (e) {
    if (e instanceof ICloudError && e.kind === "credentials") { await expire(); throw reconnect(); }
    throw new DomainError(icloudMessage(e));
  }
}
export async function saveICloudSelections(db: Database, userId: string, generation: number, version: number, calendars: { calendarId: string; title: string; color: string | null }[]) {
  if (calendars.length > 5 || new Set(calendars.map(c => c.calendarId)).size !== calendars.length) throw new DomainError("Escolha até cinco calendários.");
  await db.transaction(async tx => {
    const [row] = await tx.select().from(s.icloudConnections).where(eq(s.icloudConnections.userId, userId)).for("update");
    if (!row || row.state !== "active" || row.generation !== generation || row.version !== version) throw conflict();
    await tx.delete(s.icloudCalendarSelections).where(eq(s.icloudCalendarSelections.connectionId, row.id));
    if (calendars.length) await tx.insert(s.icloudCalendarSelections).values(calendars.map(c => ({ connectionId: row.id, calendarKey: digest(c.calendarId), ...c })));
    await tx.update(s.icloudConnections).set({ version: row.version + 1 }).where(eq(s.icloudConnections.id, row.id));
  });
}
