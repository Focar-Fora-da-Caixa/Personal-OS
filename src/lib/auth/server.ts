import "server-only";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDatabase } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { readConfig } from "@/lib/env";
import { ensureUserWorkspace } from "@/features/settings/bootstrap";
import { createAppAuth } from "./configuration";
import { isGoogleAccount, isVerifiedEmail } from "./policy";

let auth: ReturnType<typeof createAppAuth> | undefined;
export function getAuth() {
  if (auth) return auth;
  const { config } = readConfig();
  if (!config) throw new Error("Autenticação não configurada.");
  return auth = createAppAuth(getDatabase(), config);
}
export const getUserSession = cache(async () => {
  if (!readConfig().config) return null;
  const current = await getAuth().api.getSession({ headers: await headers() });
  if (!current || !isVerifiedEmail(current.user.email, current.user.emailVerified)) return null;
  const [identity] = await getDatabase().select({ provider: schema.account.providerId, subject: schema.account.accountId }).from(schema.account)
    .where(and(eq(schema.account.userId, current.user.id), eq(schema.account.providerId, "google"))).limit(1);
  return identity && isGoogleAccount(identity.provider, identity.subject) ? current : null;
});
export const requireUserSession = cache(async () => {
  const current = await getUserSession();
  if (!current) redirect("/login");
  // Every entry point is ready on the first request, independent of layout order.
  await ensureUserWorkspace(getDatabase(), current.user.id);
  return current;
});
