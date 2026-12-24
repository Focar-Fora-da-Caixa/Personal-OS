import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { readBrowserShortcuts } from "@/features/browser-shortcuts/repository";
import { readGuide } from "@/features/guide/repository";
import { connectInput, tokenInput, type ExtensionBootstrap } from "./domain";
type Database = MySql2Database<typeof s>;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const challengeFor = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");
const secret = () => randomBytes(32).toString("base64url");
const denied = () => new Error("Conexão inválida ou expirada. Inicie novamente pela extensão.");
export async function authorizeExtension(db: Database, userId: string, input: unknown, now = new Date()) {
  const data = connectInput.parse(input), code = secret();
  await db.transaction(async tx => {
    const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    if (!owner) throw denied();
    await tx.delete(s.extensionAuthorizations).where(and(eq(s.extensionAuthorizations.userId, userId), lte(s.extensionAuthorizations.expiresAt, now)));
    const pending = await tx.select({ id: s.extensionAuthorizations.id }).from(s.extensionAuthorizations).where(eq(s.extensionAuthorizations.userId, userId));
    if (pending.length >= 5) throw new Error("Há conexões aguardando confirmação. Aguarde dois minutos e tente novamente.");
    await tx.insert(s.extensionAuthorizations).values({ id: randomUUID(), userId, manageShortcuts: data.scope === "shortcuts", codeHash: hash(code), challenge: data.challenge, expiresAt: new Date(now.getTime() + 120000) });
  });
  return { code, request: data.request };
}
export async function exchangeExtensionCode(db: Database, input: unknown, now = new Date()) {
  const data = tokenInput.parse(input), token = secret(), expiresAt = new Date(now.getTime() + 30 * 86400000);
  await db.transaction(async tx => {
    const [grant] = await tx.select().from(s.extensionAuthorizations).where(eq(s.extensionAuthorizations.codeHash, hash(data.code))).for("update");
    if (!grant || grant.expiresAt <= now || !timingSafeEqual(Buffer.from(grant.challenge), Buffer.from(challengeFor(data.verifier)))) throw denied();
    // Serialize the per-account device limit even for concurrent exchanges.
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, grant.userId)).for("update");
    await tx.delete(s.extensionSessions).where(and(eq(s.extensionSessions.userId, grant.userId), lte(s.extensionSessions.expiresAt, now)));
    const active = await tx.select({ id: s.extensionSessions.id }).from(s.extensionSessions).where(eq(s.extensionSessions.userId, grant.userId));
    if (active.length >= 10) throw new Error("Remova uma conexão antiga nas configurações do Pepu.");
    await tx.delete(s.extensionAuthorizations).where(eq(s.extensionAuthorizations.id, grant.id));
    await tx.insert(s.extensionSessions).values({ id: randomUUID(), userId: grant.userId, manageShortcuts: grant.manageShortcuts, tokenHash: hash(token), expiresAt, lastSeenAt: now });
  });
  return { token, expiresAt: expiresAt.toISOString() };
}
export async function authenticateExtension(db: Database, authorization: string | null, now = new Date()) {
  const raw = authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!raw) return null;
  const [session] = await db.select({ id: s.extensionSessions.id, userId: s.extensionSessions.userId, manageShortcuts: s.extensionSessions.manageShortcuts, lastSeenAt: s.extensionSessions.lastSeenAt }).from(s.extensionSessions)
    .innerJoin(s.user, eq(s.user.id, s.extensionSessions.userId)).where(and(eq(s.extensionSessions.tokenHash, hash(raw)), gt(s.extensionSessions.expiresAt, now), eq(s.user.emailVerified, true)));
  if (!session) return null;
  if (now.getTime() - session.lastSeenAt.getTime() > 300000) await db.update(s.extensionSessions).set({ lastSeenAt: now }).where(eq(s.extensionSessions.id, session.id));
  return session;
}
export async function readExtensionBootstrap(db: Database, userId: string, manageShortcuts = false): Promise<ExtensionBootstrap> {
  const [owner] = await db.select({ id: s.user.id, name: s.user.name, email: s.user.email, nickname: s.preferences.nickname, theme: s.preferences.theme, timezone: s.preferences.timezone, weekStartsOn: s.preferences.weekStartsOn })
    .from(s.user).leftJoin(s.preferences, eq(s.preferences.userId, s.user.id)).where(eq(s.user.id, userId));
  if (!owner) throw denied();
  return { capabilities: { shortcuts: manageShortcuts }, ...(manageShortcuts ? { shortcuts: await db.transaction(tx => readBrowserShortcuts(tx, userId), { isolationLevel: "repeatable read", accessMode: "read only" }) } : {}), profile: { id: owner.id, name: owner.nickname || owner.name, email: owner.email, theme: owner.theme ?? "system" }, guide: await readGuide(db, userId, owner.timezone ?? "America/Sao_Paulo", owner.weekStartsOn ?? 1) };
}
export async function listExtensionSessions(db: Database, userId: string) {
  return db.select({ id: s.extensionSessions.id, createdAt: s.extensionSessions.createdAt, lastSeenAt: s.extensionSessions.lastSeenAt, expiresAt: s.extensionSessions.expiresAt }).from(s.extensionSessions).where(and(eq(s.extensionSessions.userId, userId), gt(s.extensionSessions.expiresAt, new Date())));
}
export async function revokeExtensionSession(db: Database, userId: string, id: string) {
  await db.delete(s.extensionSessions).where(and(eq(s.extensionSessions.userId, userId), eq(s.extensionSessions.id, id)));
}
