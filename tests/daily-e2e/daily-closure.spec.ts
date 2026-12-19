import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn, shiftDate } from "../../src/features/daily/domain";

test("daily closure: compact reflection, draft, optional notes, frozen history and private ownership", async ({ page, context, browser }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], second = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
  try {
    for (let i = 0; i < owners.length; i++) {
      const userId = owners[i], token = randomUUID();
      await db.insert(s.user).values({ id: userId, name: "Review Period UI", email: `${userId}@example.com`, emailVerified: true });
      await db.insert(s.account).values({ id: randomUUID(), userId, providerId: "google", accountId: randomUUID() });
      await db.insert(s.session).values({ id: randomUUID(), userId, token, expiresAt: new Date(Date.now() + 3600000) });
      const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
      await (i ? second : context).addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    }

    const today = todayIn("America/Sao_Paulo"), taskId = randomUUID();
    await db.insert(s.tasks).values({ id: taskId, userId: owners[0], title: "Pendente preservada", status: "todo", scheduledDate: today });
    await page.goto(`/daily?date=${today}`);
    await page.getByRole("region", { name: "Encerramento do dia", exact: true }).getByRole("link", { name: "Encerrar dia", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Encerramento do dia", exact: true })).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(2);
    await page.getByRole("textbox", { name: "O que vale registrar deste dia?", exact: true }).fill("Avanço diário preservado");
    await page.getByRole("textbox", { name: "Qual é o foco do próximo dia?", exact: true }).fill("Preparar proposta");
    await page.getByText("Mais reflexões (opcional)", { exact: true }).click();
    await page.getByRole("textbox", { name: "O que você aprendeu?", exact: true }).fill("Opcional preservado");
    await page.getByText("Mais reflexões (opcional)", { exact: true }).click();
    await page.getByRole("button", { name: "Salvar rascunho", exact: true }).click();
    await expect(page).toHaveURL(/\/reviews\/[a-f0-9-]+$/);
    const reviewUrl = page.url();
    await page.goto(`/daily?date=${today}`);
    await page.getByRole("link", { name: "Continuar encerramento", exact: true }).click();
    await page.getByRole("button", { name: "Encerrar dia", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Reflexão concluída", exact: true })).toBeVisible();
    await expect(page.locator(".review-answers").first().getByText("Opcional preservado", { exact: true })).toBeVisible();
    const task = (await db.select().from(s.tasks).where(eq(s.tasks.id, taskId)))[0];
    expect(task.status).toBe("todo"); expect(task.scheduledDate).toBe(today);
    await db.update(s.tasks).set({ status: "done", completedAt: new Date() }).where(eq(s.tasks.id, taskId));
    await page.reload();
    expect((await db.select().from(s.reviews).where(eq(s.reviews.userId, owners[0])))[0].metricsSnapshot?.pendingTasks).toBe(1);
    await page.getByRole("button", { name: "Reabrir encerramento", exact: true }).click();
    await expect(page.getByRole("textbox", { name: "O que vale registrar deste dia?", exact: true })).toHaveValue("Avanço diário preservado");
    await page.getByText("Mais reflexões (opcional)", { exact: true }).click();
    await expect(page.getByRole("textbox", { name: "O que você aprendeu?", exact: true })).toHaveValue("Opcional preservado");
    await page.getByRole("textbox", { name: "O que vale registrar deste dia?", exact: true }).fill("Avanço atualizado");
    await page.getByRole("button", { name: "Encerrar dia", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Reflexão concluída", exact: true })).toBeVisible();
    expect((await db.select().from(s.reviewEvents).where(eq(s.reviewEvents.userId, owners[0]))).length).toBe(3);
    const other = await second.newPage(); await other.goto(reviewUrl);
    await expect(other.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
    await page.goto("/reviews?type=daily&q=preservado");
    await expect(page.getByRole("link", { name: "Abrir revisão", exact: true })).toHaveCount(1);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/daily?date=${today}`);
    await expect(page.getByRole("region", { name: "Encerramento do dia", exact: true }).getByText("Dia encerrado", { exact: true })).toBeVisible();
    await page.locator(".daily-closure").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: info.outputPath("daily-closure-mobile.png") });
    await page.getByRole("link", { name: "Ver encerramento", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Reflexão concluída", exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath("daily-reflection-mobile.png"), fullPage: true });
    await page.goto(`/daily?date=${shiftDate(today, 1)}`);
    await expect(page.getByRole("link", { name: "Encerrar dia", exact: true })).toHaveCount(0);
    await page.goto(`/reviews/new?type=daily&date=${shiftDate(today, 1)}`);
    await expect(page.getByRole("button", { name: "Encerrar dia", exact: true })).toHaveCount(0);
  } finally {
    await second.close();
    for (const userId of owners) {
      for (const table of [s.reviewEvents, s.reviews, s.tasks, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    }
    await client.end();
  }
});
