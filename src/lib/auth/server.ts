import "server-only";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDatabase } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { readConfig } from "@/lib/env";
import { isOwnerAccount, isOwnerEmail } from "./policy";

function createAuth() {
  const { config } = readConfig();
  if (!config) throw new Error("Autenticação não configurada.");
  const db = getDatabase();
  return betterAuth({
    appName: "Personal OS",
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "mysql", schema }),
    socialProviders: { google: {
      clientId: config.GOOGLE_CLIENT_ID,
      clientSecret: config.GOOGLE_CLIENT_SECRET,
      requireEmailVerification: true,
      disableIdTokenSignIn: true,
      prompt: "select_account",
    } },
    emailAndPassword: { enabled: false },
    account: { accountLinking: { enabled: false }, encryptOAuthTokens: true, storeAccountCookie: false, storeStateStrategy: "database" },
    advanced: { database: { generateId: () => crypto.randomUUID() } },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, cookieCache: { enabled: false } },
    databaseHooks: {
      user: { create: { before: async (candidate) => {
        if (!isOwnerEmail(candidate.email, candidate.emailVerified, config.OWNER_EMAIL)) {
          throw new APIError("FORBIDDEN", { message: "Esta conta não está autorizada." });
        }
      } } },
      account: { create: { before: async (candidate) => {
        if (!isOwnerAccount(candidate.providerId, candidate.accountId, config.OWNER_GOOGLE_SUB)) {
          throw new APIError("FORBIDDEN", { message: "Esta conta não está autorizada." });
        }
      } } },
      session: { create: { before: async (candidate) => {
        const [owner] = await db.select().from(schema.user).where(eq(schema.user.id, candidate.userId)).limit(1);
        const [identity] = await db.select().from(schema.account).where(and(eq(schema.account.userId, candidate.userId), eq(schema.account.providerId, "google"))).limit(1);
        if (!owner || !identity || !isOwnerEmail(owner.email, owner.emailVerified, config.OWNER_EMAIL) || !isOwnerAccount(identity.providerId, identity.accountId, config.OWNER_GOOGLE_SUB)) {
          throw new APIError("FORBIDDEN", { message: "Esta conta não está autorizada." });
        }
      } } },
    },
  });
}

let auth: ReturnType<typeof createAuth> | undefined;
export function getAuth() { return auth ??= createAuth(); }

export async function getOwnerSession() {
  const { config } = readConfig();
  if (!config) return null;
  const current = await getAuth().api.getSession({ headers: await headers() });
  if (!current || !isOwnerEmail(current.user.email, current.user.emailVerified, config.OWNER_EMAIL)) return null;
  const [identity] = await getDatabase().select({ provider: schema.account.providerId, subject: schema.account.accountId }).from(schema.account)
    .where(and(eq(schema.account.userId, current.user.id), eq(schema.account.providerId, "google"))).limit(1);
  return identity && isOwnerAccount(identity.provider, identity.subject, config.OWNER_GOOGLE_SUB) ? current : null;
}

export async function requireOwnerSession() {
  const current = await getOwnerSession();
  if (!current) redirect("/login");
  return current;
}
