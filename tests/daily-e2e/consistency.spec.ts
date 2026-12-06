import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn, shiftDate, dayLabel } from "../../src/features/daily/domain";

test("consistency: real Home data, task/habit updates, date links and mobile help", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), token = randomUUID(), area = randomUUID(), habit = randomUUID(), rule = randomUUID(), today = todayIn("America/Sao_Paulo");
  try {
    await db.insert(s.user).values({ id: owner, name: "Constância UI", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.areas).values({ id: area, userId: owner, code: "health", name: "Saúde", sortOrder: 0 });
    await db.insert(s.habits).values({ id: habit, userId: owner, areaId: area, name: "Caminhada de constância", startedOn: shiftDate(today, -14) });
    await db.insert(s.habitSchedules).values({ id: rule, userId: owner, habitId: habit, effectiveFrom: shiftDate(today, -14), frequency: "daily", recordingMode: "check", weekdays: [], timezone: "America/Sao_Paulo", target: "1", unit: "vez" });
    await db.insert(s.habitLogs).values([1, 2].map(offset => ({ id: randomUUID(), userId: owner, habitId: habit, scheduleId: rule, date: shiftDate(today, -offset), quantity: "1", state: "completed" as const })));
    await db.insert(s.tasks).values([{ id: randomUUID(), userId: owner, title: "Passo anterior", status: "done", scheduledDate: shiftDate(today, -3), completedAt: new Date(`${shiftDate(today, -3)}T15:00:00Z`) }, { id: randomUUID(), userId: owner, title: "Passo de hoje", status: "todo", scheduledDate: today }]);
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/"); const card = page.getByRole("region", { name: "Constância", exact: true });
    await expect(card).toContainText("14%"); await expect(card).toContainText("2 de 14 metas de hábitos cumpridas");
    await expect(card.locator(".consistency-week > li")).toHaveCount(7);
    await expect(card.getByRole("list", { name: "Conquistas de dias ativos", exact: true })).toContainText("3 dias: conquistado");
    await page.getByRole("button", { name: "Concluir Passo de hoje", exact: true }).click();
    await expect(card.getByRole("link", { name: `${dayLabel(today)}: Dia ativo`, exact: true })).toBeVisible();
    await expect(card).toContainText("14%");
    await page.getByRole("checkbox", { name: "Marcar Caminhada de constância", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Desmarcar Caminhada de constância", exact: true })).toBeChecked();
    await page.getByRole("button", { name: "Reabrir Passo de hoje", exact: true }).click();
    await expect(card.getByRole("link", { name: `${dayLabel(today)}: Dia ativo`, exact: true })).toBeVisible();
    await page.getByRole("checkbox", { name: "Desmarcar Caminhada de constância", exact: true }).click();
    await expect(card.getByRole("link", { name: `${dayLabel(today)}: Em andamento`, exact: true })).toBeVisible();
    await card.getByRole("link", { name: `${dayLabel(today)}: Em andamento`, exact: true }).click(); await expect(page).toHaveURL(new RegExp(`/daily\\?date=${today}$`));
    await page.goto("/"); await page.setViewportSize({ width: 390, height: 844 }); await card.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: info.outputPath("consistency-mobile.png"), fullPage: false });
    await card.getByRole("button", { name: "Ajuda: Constância", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Ajuda: Constância", exact: true })).toContainText("Pausas ficam neutras"); await page.keyboard.press("Escape");
  } finally {
    for (const table of [s.taskEvents, s.tasks, s.habitLogs, s.habitSchedules, s.habits, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(s.user).where(eq(s.user.id, owner)); await client.end();
  }
});
