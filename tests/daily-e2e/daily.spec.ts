import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { serializeSignedCookie } from "better-call";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as s from "../../src/lib/db/schema";
import { TEST_OWNER, TEST_SECRET } from "../../playwright.daily.config";
import { shiftDate, todayIn } from "../../src/features/daily/domain";

test("capturar, planejar amanhã, priorizar, concluir; hábito parcial e persistência", async ({ page, context }) => {
  test.setTimeout(120000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema: s, mode: "default" });
  const userId = randomUUID(); const token = randomUUID();
  try {
    await db.insert(s.user).values({ id: userId, name: "Teste de interface", email: TEST_OWNER, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId, providerId: "google", accountId: randomUUID() });
    await db.insert(s.session).values({ id: randomUUID(), userId, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/inbox");
    await expect(page.getByRole("heading", { name: "Inbox", exact: true })).toBeVisible();
    await page.getByLabel("Nova tarefa").fill("Tarefa do percurso de teste");
    await page.getByRole("button", { name: "Adicionar tarefa" }).click();
    await expect(page.getByText("Tarefa salva no Inbox.", { exact: true })).toBeVisible();
    await page.getByText("Editar e planejar", { exact: true }).click();
    const tomorrow = shiftDate(todayIn("America/Sao_Paulo"), 1);
    await page.getByLabel("Planejada para", { exact: true }).fill(tomorrow);
    await page.getByRole("button", { name: "Salvar tarefa", exact: true }).click();
    await expect(page.getByText("Inbox vazio.", { exact: false })).toBeVisible();
    await page.goto(`/daily?date=${tomorrow}`);
    await expect(page.getByText("Tarefa do percurso de teste", { exact: true }).first()).toBeVisible();
    await page.getByLabel("Prioridade principal").selectOption({ label: "Tarefa do percurso de teste" });
    await page.getByLabel("Notas do dia").fill("Nota do percurso.");
    await page.getByRole("button", { name: "Salvar planejamento" }).click();
    await expect(page.getByText("Planejamento salvo.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Notas do dia")).toHaveValue("Nota do percurso.");
    await page.getByRole("button", { name: "Concluir Tarefa do percurso de teste", exact: true }).click();
    await expect(page.getByRole("button", { name: "Reabrir Tarefa do percurso de teste" })).toBeVisible();
    await page.goto("/tasks?filter=done");
    await expect(page.getByRole("button", { name: "Reabrir Tarefa do percurso de teste" })).toBeVisible();
    await page.goto("/habits");
    await page.getByLabel("Nome do hábito").fill("Água do percurso");
    await page.getByLabel("Meta por dia").fill("8");
    await page.getByLabel("Unidade", { exact: true }).fill("copos");
    await page.getByRole("button", { name: "Criar hábito", exact: true }).click();
    await expect(page.getByText("Hábito criado.", { exact: true })).toBeVisible();
    await page.getByLabel("Quantidade (copos)").fill("2,5");
    await page.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(page.getByText("2.5 / 8 copos · Parcial")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Quantidade (copos)")).toHaveValue("2.5");
    await page.getByLabel("Quantidade (copos)").fill("8");
    await page.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(page.getByText("8 / 8 copos · Concluído")).toBeVisible();
    for (const route of ["/", "/daily", "/inbox", "/tasks", "/habits"]) {
      await page.goto(route);
      for (const width of [360, 768, 1280, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} em ${width}px`).toBeTruthy();
      }
    }
    await page.goto("/");
    for (const value of ["Disciplina", "Constância", "Confiança", "Confiabilidade", "Temperança"]) await expect(page.getByRole("heading", { name: value, exact: true })).toBeVisible();
    await page.screenshot({ path: "test-results/daily-home-desktop.png", fullPage: true });
    await page.setViewportSize({ width: 360, height: 900 });
    await expect(page.locator(".sidebar")).toHaveCSS("position", "relative");
    await page.screenshot({ path: "test-results/daily-home-mobile.png", fullPage: false });
    await page.goto(`/daily?date=${tomorrow}`);
    await page.screenshot({ path: "test-results/daily-plan-mobile.png", fullPage: false });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: "test-results/daily-plan-desktop.png", fullPage: true });
  } finally {
    for (const table of [s.habitLogs, s.habitSchedules, s.habits, s.dailyPriorities, s.dailyPlans, s.taskEvents, s.tasks, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
    await db.delete(s.user).where(eq(s.user.id, userId));
    await client.end();
  }
});
