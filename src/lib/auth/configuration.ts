import { PRODUCT_NAME } from "@/lib/product";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as schema from "@/lib/db/schema";
import type { AppConfig } from "@/lib/env";
import { isBasicLoginScope, isGoogleAccount, isVerifiedEmail, LOGIN_SCOPES } from "./policy";

type Database = MySql2Database<typeof schema>;
// Same factory for production and protocol tests; no test endpoints or login bypass.
export function createAppAuth(db: Database, config: AppConfig) {
  return betterAuth({
    appName: PRODUCT_NAME,
    baseURL: config.BETTER_AUTH_URL,
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: [new URL(config.BETTER_AUTH_URL).origin],
    database: drizzleAdapter(db, { provider: "mysql", schema }),
    socialProviders: { google: {
      clientId: config.GOOGLE_CLIENT_ID,
      clientSecret: config.GOOGLE_CLIENT_SECRET,
      scope: [...LOGIN_SCOPES], disableDefaultScope: true,
      includeGrantedScopes: false,
      requireEmailVerification: true,
      disableIdTokenSignIn: true,
      prompt: "select_account",
    } },
    emailAndPassword: { enabled: false },
    account: { accountLinking: { enabled: false }, encryptOAuthTokens: true, storeAccountCookie: false, storeStateStrategy: "database" },
    advanced: { database: { generateId: () => crypto.randomUUID() }, trustedProxyHeaders: false },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24, cookieCache: { enabled: false } },
    rateLimit: { enabled: true, storage: "memory", window: 60, max: 100, customRules: { "/sign-in/social": { window: 60, max: 12 } } },
    hooks: { before: createAuthMiddleware(async ctx => {
      if (ctx.path === "/link-social" || ctx.path === "/unlink-account") throw new APIError("FORBIDDEN", { message: "Gerencie as integrações pela página Agenda." });
      if (ctx.path === "/sign-in/social") {
        if (ctx.body?.provider !== "google" || ctx.body?.scopes?.some((scope: string) => !isBasicLoginScope(scope)) || ctx.body?.additionalParams) {
          throw new APIError("BAD_REQUEST", { message: `Use o login Google do ${PRODUCT_NAME}. As agendas têm conexão separada.` });
        }
      }
    }) },
    databaseHooks: {
      user: { create: { before: async candidate => {
        if (!isVerifiedEmail(candidate.email, candidate.emailVerified)) throw new APIError("FORBIDDEN", { message: "Use uma conta Google com email verificado." });
      } } },
      account: { create: { before: async candidate => {
        if (!isGoogleAccount(candidate.providerId, candidate.accountId)) throw new APIError("FORBIDDEN", { message: "Entre usando sua conta Google." });
      } } },
      session: { create: { before: async candidate => {
        const [person] = await db.select().from(schema.user).where(eq(schema.user.id, candidate.userId)).limit(1);
        const [identity] = await db.select().from(schema.account).where(and(eq(schema.account.userId, candidate.userId), eq(schema.account.providerId, "google"))).limit(1);
        if (!person || !identity || !isVerifiedEmail(person.email, person.emailVerified) || !isGoogleAccount(identity.providerId, identity.accountId)) {
          throw new APIError("FORBIDDEN", { message: "Entre usando sua conta Google verificada." });
        }
      } } },
    },
  });
}
