import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn } from "../../src/features/daily/domain";

test("habit calendar: precise daily states, edits, pause, future, history and private mobile view", async ({ page, context, browser }, info) => {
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

    const area = randomUUID(), habit = randomUUID(), schedule = randomUUID();
    await db.insert(s.areas).values({ id: area, userId: owners[0], code: "health", name: "Saúde", sortOrder: 0 });
    await db.insert(s.habits).values({ id: habit, userId: owners[0], areaId: area, name: "Beber água", startedOn: "2026-12-01" });
    await db.insert(s.habitSchedules).values({ id: schedule, userId: owners[0], habitId: habit, frequency: "daily", recordingMode: "count", target: "8", unit: "copos", effectiveFrom: "2026-12-01", weekdays: [], timezone: "America/Sao_Paulo" });
    await db.insert(s.habitLogs).values({ id: randomUUID(), userId: owners[0], habitId: habit, scheduleId: schedule, date: "2026-12-07", quantity: "3", state: "partial" });
    await db.insert(s.habitPauses).values({ id: randomUUID(), userId: owners[0], habitId: habit, startsOn: "2026-12-05", endsOn: "2026-12-06" });
    await page.goto(`/habits/${habit}?date=2026-12-07`);
    const calendar = page.getByRole("region", { name: "Calendário do hábito", exact: true });
    await expect(calendar.locator('a[data-selected="true"]')).toHaveAttribute("data-state", "partial");
    await calendar.getByRole("textbox", { name: "Quantidade (copos)", exact: true }).fill("8");
    await calendar.getByRole("button", { name: "Registrar", exact: true }).click();
    await expect(calendar.locator('a[data-selected="true"]')).toHaveAttribute("data-state", "completed");
    await expect.poll(async () => (await db.select().from(s.habitLogs).where(eq(s.habitLogs.habitId, habit)))[0]?.quantity).toBe("8.000000");
    await calendar.locator(`a[href="/habits/${habit}?date=2026-12-05#habit-calendar"]`).click();
    await expect(calendar.locator('a[data-selected="true"]')).toHaveAttribute("data-state", "paused");
    await expect(calendar.getByRole("button", { name: "Registrar", exact: true })).toHaveCount(0);
    const today = todayIn("America/Sao_Paulo"), tomorrow = new Date(`${today}T12:00:00Z`); tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
    await page.goto(`/habits/${habit}?date=${tomorrow.toISOString().slice(0,10)}`);
    await expect(calendar.locator('a[data-selected="true"]')).toHaveAttribute("data-state", "future");
    await expect(calendar.getByRole("button", { name: "Registrar", exact: true })).toHaveCount(0);
    await page.goto(`/habits/${habit}?date=2026-12-07`);
    await calendar.getByRole("link", { name: "Mês anterior", exact: true }).click();
    await expect(page).toHaveURL(/date=2026-11-01/);
    await page.goto(`/habits/${habit}?date=2026-12-07`);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(calendar.locator('a[data-selected="true"]')).toHaveAttribute("data-state", "completed");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.setViewportSize({ width: 390, height: 1200 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("habit-calendar-mobile.png"), animations: "disabled" });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await calendar.screenshot({ path: info.outputPath("habit-calendar-desktop.png"), animations: "disabled" });
    const other = await second.newPage(); await other.goto(`/habits/${habit}?date=2026-12-07`);
    await expect(other.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
    await db.update(s.habits).set({ archivedAt: new Date() }).where(eq(s.habits.id, habit));
    await page.reload(); await expect(calendar.locator('a[data-selected="true"]')).toHaveAttribute("data-state", "completed");
    await expect(calendar.getByRole("button", { name: "Registrar", exact: true })).toHaveCount(0);
  } finally {
    await second.close();
    for (const userId of owners) {
      for (const table of [s.habitLogs, s.habitPauses, s.habitSchedules, s.habitGoals, s.habits, s.reviewEvents, s.reviews, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    }
    await client.end();
  }
});
