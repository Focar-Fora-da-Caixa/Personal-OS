import { randomUUID } from "node:crypto";
import { test, expect, deferNickname } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { saveGoal, saveProject } from "../../src/features/planning/repository";
import { createHabit } from "../../src/features/daily/repository";
import { todayIn } from "../../src/features/daily/domain";

test("beta: initialization and private records across two independent browser sessions", async ({ browser }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const ids = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const contexts = await Promise.all(ids.map(() => browser.newContext({ baseURL: "http://127.0.0.1:3100", viewport: { width: 1280, height: 900 } })));
  const pages = await Promise.all(contexts.map(c => c.newPage()));
  for (const page of pages) await deferNickname(page);
  try {
    for (let i = 0; i < ids.length; i++) {
      await db.insert(s.user).values({ id: ids[i], name: `Pessoa Beta ${i + 1}`, email: `public-${ids[i]}@example.com`, emailVerified: i !== 2 });
      await db.insert(s.account).values({ id: randomUUID(), userId: ids[i], providerId: i === 3 ? "github" : "google", accountId: randomUUID() });
      const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: ids[i], token, expiresAt: new Date(Date.now() + 3600000) });
      const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
      await contexts[i].addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    }
    const [a, b, unverified, wrongProvider] = pages;
    for (const page of [a, b]) {
      await page.goto("/"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator(".values-strip article")).toHaveCount(5); await expect(page.locator(".areas-list li")).toHaveCount(8);
    }
    for (let i = 0; i < 2; i++) {
      expect((await (await contexts[i].request.get("/api/v1/me")).json()).data.id).toBe(ids[i]);
      expect((await db.select().from(s.tasks).where(eq(s.tasks.userId, ids[i]))).length).toBe(0);
    }
    await a.goto("/inbox"); await a.getByLabel("Nova tarefa").fill("Registro privado da pessoa A"); await a.getByRole("button", { name: "Adicionar tarefa", exact: true }).click();
    await expect(a.getByText("Registro privado da pessoa A", { exact: true }).first()).toBeVisible();
    const [taskA] = await db.select().from(s.tasks).where(eq(s.tasks.userId, ids[0]));
    const [areaA] = await db.select().from(s.areas).where(eq(s.areas.userId, ids[0]));
    const goal = await saveGoal(db, ids[0], { id: "", expectedVersion: 0, title: "Meta privada A", description: "", areaId: areaA.id, horizonMonths: 6, dueDate: null, status: "active", manualProgress: 0, archive: "no" });
    const project = await saveProject(db, ids[0], { id: "", expectedVersion: 0, title: "Projeto privado A", description: "", areaId: areaA.id, startDate: null, dueDate: null, status: "planned", archive: "no", goalIds: [] });
    const habit = await createHabit(db, ids[0], "America/Sao_Paulo", todayIn("America/Sao_Paulo"), { name: "Hábito privado A", areaId: areaA.id, frequency: "daily", weekdays: [], target: "1", unit: "vez" });
    const review = randomUUID(); await db.insert(s.reviews).values({ id: review, userId: ids[0], type: "weekly", startsOn: "2026-11-23", endsOn: "2026-11-29", timezone: "America/Sao_Paulo", state: "draft", answers: { wins: "Reflexão privada A", challenges: "", lessons: "", nextSteps: "" }, templateVersion: 1 });
    for (const route of [`/tasks/${taskA.id}`, `/goals/${goal}`, `/projects/${project}`, `/habits/${habit}`, `/reviews/${review}`]) {
      await b.goto(route); await expect(b.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
    }
    await b.goto("/inbox"); await expect(b.getByText("Registro privado da pessoa A", { exact: true })).toHaveCount(0);
    await b.getByLabel("Nova tarefa").fill("Registro privado da pessoa B"); await b.getByRole("button", { name: "Adicionar tarefa", exact: true }).click();
    await expect(b.getByText("Registro privado da pessoa B", { exact: true }).first()).toBeVisible();
    await b.getByText("Editar e planejar", { exact: true }).click();
    const form = b.locator(".entry-form").filter({ has: b.getByRole("button", { name: "Salvar tarefa", exact: true }) });
    await form.getByLabel("Tarefa", { exact: true }).fill("Tentativa de alterar A");
    // Mutate after typing: a controlled-field rerender restores hidden values.
    // The submission must actually contain the other account's record ID.
    await form.locator('input[name="id"]').evaluate((node: HTMLInputElement, id) => { node.value = id; }, taskA.id);
    await expect(form.locator('input[name="id"]')).toHaveValue(taskA.id);
    await form.getByRole("button", { name: "Salvar tarefa", exact: true }).click();
    await expect(form.getByRole("status")).toContainText("Este registro mudou");
    const [unchanged] = await db.select().from(s.tasks).where(eq(s.tasks.id, taskA.id)); expect(unchanged.title).toBe("Registro privado da pessoa A");
    await b.goto("/calendar?provider=icloud"); await expect(b.getByRole("button", { name: "Conectar iCloud", exact: true })).toBeVisible();
    await expect(b.getByLabel("Email da Conta Apple", { exact: true })).toHaveValue("");
    for (const denied of [unverified, wrongProvider]) {
      await denied.goto("/"); await expect(denied).toHaveURL(/\/login$/);
    }
    for (const context of contexts.slice(2)) expect((await context.request.get("/api/v1/me")).status()).toBe(401);
    await b.goto("/"); await b.screenshot({ path: info.outputPath("new-account-desktop.png"), fullPage: false });
    await b.setViewportSize({ width: 390, height: 900 }); await b.screenshot({ path: info.outputPath("new-account-mobile.png"), fullPage: false });
    expect(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await b.goto("/settings");
    await b.getByRole("button", { name: "Sair", exact: true }).click(); await expect(b).toHaveURL(/\/login$/);
    await expect(b.getByText("Beta gratuito · Conta individual", { exact: true })).toBeVisible();
    expect((await contexts[1].request.get("/api/v1/me")).status()).toBe(401);
    expect((await contexts[0].request.get("/api/v1/me")).status()).toBe(200);
    await b.screenshot({ path: info.outputPath("beta-login-mobile.png"), fullPage: true });
    await b.setViewportSize({ width: 1280, height: 900 }); await b.screenshot({ path: info.outputPath("beta-login-desktop.png"), fullPage: true });
    await b.getByRole("link", { name: "Como cuidamos dos seus dados", exact: true }).click(); await expect(b.getByRole("heading", { name: "Seu espaço é individual.", exact: true })).toBeVisible();
  } finally {
    await Promise.all(contexts.map(c => c.close()));
    for (const userId of ids) {
      for (const table of [s.reviewEvents, s.reviews, s.habitGoals, s.weeklyPriorities, s.weeklyPlans, s.taskGoals, s.projectGoals, s.habitLogs, s.habitPauses, s.habitSchedules, s.habits, s.dailyPriorities, s.dailyPlans, s.taskEvents, s.tasks, s.taskRecurrenceRules, s.projects, s.goals, s.financeCategories,s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    }
    await client.end();
  }
});
