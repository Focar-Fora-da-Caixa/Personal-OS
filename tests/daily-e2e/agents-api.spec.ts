import { test, expect } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("assistants: one-time secret, scoped API requests, private settings and revocation", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), token = randomUUID();
  try {
    await db.insert(s.user).values({ id: owner, name: "API UI test", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Teste" });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/settings/assistants"); await page.getByRole("textbox", { name: "Nome da conexão", exact: true }).fill("Muse teste");
    await page.getByRole("button", { name: "Gerar token pessoal", exact: true }).click(); const dialog = page.getByRole("dialog", { name: "Guarde seu token", exact: true }); await expect(dialog).toBeVisible();
    const secret = await dialog.getByLabel("Token pessoal", { exact: true }).inputValue(); expect(secret).toMatch(/^pepu_pat_[A-Za-z0-9_-]{43}$/);
    const headers = { Authorization: `Bearer ${secret}` };
    expect((await page.request.get("/api/v1/me", { headers })).status()).toBe(200);
    expect((await page.request.get("/api/v1/me", { headers: { Authorization: "Bearer invalid" } })).status()).toBe(401); // No cookie fallback.
    const denied = await page.request.post("/api/v1/inbox", { headers: { ...headers, "Idempotency-Key": randomUUID() }, data: { text: "Denied by read scope" } }); expect(denied.status()).toBe(403);
    const today = await page.request.get("/api/v1/today", { headers }); expect(today.status()).toBe(200); expect((await today.json()).timezone).toBe("America/Sao_Paulo");
    const schema = await (await page.request.get("/api/v1/openapi.json")).json(); expect(schema.paths["/today"].get.operationId).toBe("get_today");
    await dialog.getByRole("button", { name: "Já guardei" }).click(); await expect(dialog).not.toBeVisible(); await page.reload(); await expect(page.locator("body")).not.toContainText(secret); await expect(page.getByRole("button", { name: "Revogar Muse teste", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Revogar Muse teste", exact: true }).click(); await expect(page.getByText("Revogado", { exact: false })).toBeVisible(); expect((await page.request.get("/api/v1/me", { headers })).status()).toBe(401);
    await page.getByRole("textbox", { name: "Nome da conexão", exact: true }).fill("Muse " + "A".repeat(75)); await page.getByRole("checkbox", { name: "Permitir criar, editar, concluir e arquivar tarefas", exact: true }).check(); await page.getByRole("button", { name: "Gerar token pessoal", exact: true }).click(); await expect(dialog).toBeVisible();
    const writeSecret = await dialog.getByLabel("Token pessoal", { exact: true }).inputValue(), writeHeaders = { Authorization: `Bearer ${writeSecret}`, "Idempotency-Key": randomUUID() };
    await dialog.getByRole("button", { name: "Já guardei" }).click();
    const createTask = await page.request.post("/api/v1/tasks", { headers: { ...writeHeaders, "Idempotency-Key": randomUUID() }, data: { title: "Tarefa API — teste sintético", scheduled_date: "2027-01-02" } }); expect(createTask.status()).toBe(201); const createdTask = await createTask.json();
    expect((await page.request.get(`/api/v1/tasks/${createdTask.data.id}`, { headers: writeHeaders })).status()).toBe(200); expect((await page.request.get("/api/v1/tasks?status=all&limit=1", { headers: writeHeaders })).status()).toBe(200);
    const capture = await page.request.post("/api/v1/inbox", { headers: writeHeaders, data: { text: "Revisar o planejamento — teste sintético local" } }); expect(capture.status()).toBe(201); const captured = await capture.json();
    const complete = await page.request.patch(`/api/v1/tasks/${captured.data.id}`, { headers: { ...writeHeaders, "Idempotency-Key": randomUUID() }, data: { expected_version: captured.data.version, status: "done" } }); expect(complete.status()).toBe(200); const completed = await complete.json(); expect(completed.data.completed_at).toBeTruthy();
    const replay = await page.request.post("/api/v1/inbox", { headers: writeHeaders, data: { text: "Revisar o planejamento — teste sintético local" } }); expect((await replay.json()).data.id).toBe(captured.data.id); expect(replay.headers()["idempotency-replayed"]).toBe("true");
    expect((await page.request.delete(`/api/v1/tasks/${captured.data.id}`, { headers: writeHeaders })).status()).toBe(405);
    await writeFile(info.outputPath("api-examples.json"), JSON.stringify({ environment: "isolated local test database; synthetic data; credentials omitted", createTask: { request: { method: "POST", path: "/api/v1/tasks", body: { title: "Tarefa API — teste sintético", scheduled_date: "2027-01-02" } }, response: createdTask }, inbox: { request: { method: "POST", path: "/api/v1/inbox", body: { text: "Revisar o planejamento — teste sintético local" } }, response: captured }, patch: { request: { method: "PATCH", path: `/api/v1/tasks/${captured.data.id}`, body: { expected_version: captured.data.version, status: "done" } }, response: completed }, read_only_post_status: denied.status() }, null, 2));
    await page.getByRole("button", { name: "Revogar Muse " + "A".repeat(75), exact: true }).click(); await expect(page.getByRole("button", { name: "Revogar Muse " + "A".repeat(75), exact: true })).toHaveCount(0);
    // Only synthetic, revoked metadata appears in screenshots. The raw token is never captured.
    for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ reducedMotion: "reduce" }); await page.setViewportSize({ width, height: 900 }); await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1); await page.screenshot({ path: info.outputPath(`assistants-${width}-${theme}.png`), fullPage: true, animations: "disabled" });
    }
    await page.getByRole("textbox", { name: "Nome da conexão", exact: true }).fill("Stale screen"); await page.locator('input[name="account_id"]').first().evaluate((input: HTMLInputElement) => { input.value = "another-account"; }); await page.getByRole("button", { name: "Gerar token pessoal", exact: true }).click(); await expect(page.getByRole("alert").filter({ hasText: "A conta mudou" })).toBeVisible();
  } finally { try { for (const table of [s.agentRequests, s.agentTokens, s.taskEvents, s.tasks, s.preferences, s.account, s.session]) await db.delete(table).where(eq(table.userId, owner)); await db.delete(s.user).where(eq(s.user.id, owner)); } finally { await client.end(); } }
});
