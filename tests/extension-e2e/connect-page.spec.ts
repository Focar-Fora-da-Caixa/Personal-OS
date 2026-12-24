import { test, expect } from "@playwright/test";
import { randomBytes, randomUUID } from "node:crypto";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { challengeFor, exchangeExtensionCode } from "../../src/features/browser-extension/repository";
import { TEST_SECRET } from "../../playwright.daily.config";
test("web approval: safe login continuation, explicit consent, narrow grant and device removal", async ({ page, context }) => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), token = randomUUID(), verifier = randomBytes(32).toString("base64url"), request = randomUUID();
  const route = `/extension/connect?${new URLSearchParams({ request, challenge: challengeFor(verifier), scope: "shortcuts" })}`;
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await page.goto(route); await expect(page).toHaveURL(/\/login\?next=/); await expect(page.getByRole("button", { name: "Entrar com Google" })).toBeVisible();
    await db.insert(s.user).values({ id: owner, name: "Consent test", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, accountId: owner, providerId: "google" });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Consent" });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.addInitScript(() => { Object.defineProperty(window, "chrome", { configurable: true, value: { runtime: { sendMessage: async (_id: string, value: unknown) => { (window as unknown as { captured: unknown }).captured = value; return { ok: true }; } } } }); });
    await page.goto(route); await expect(page.getByRole("heading", { name: "Conectar como Consent test" })).toBeVisible();
    expect((await db.select().from(s.extensionAuthorizations).where(eq(s.extensionAuthorizations.userId, owner))).length).toBe(0);
    await page.getByRole("button", { name: "Conectar esta conta" }).click(); await expect(page.getByRole("status")).toContainText("Conectado");
    const grant = await page.evaluate(() => (window as unknown as { captured: { code: string } }).captured);
    await exchangeExtensionCode(db, { code: grant.code, verifier });
    await page.goto("/settings/extension"); await expect(page.getByText("Chrome · conexão 1")).toBeVisible(); await page.getByRole("button", { name: "Desconectar", exact: true }).click(); await expect(page.getByText("Nenhum Chrome conectado.")).toBeVisible();
  } finally {
    try { for (const table of [s.extensionSessions, s.extensionAuthorizations, s.preferences, s.account, s.session]) await db.delete(table).where(eq(table.userId, owner)); await db.delete(s.user).where(eq(s.user.id, owner)); } finally { await client.end(); }
  }
});
