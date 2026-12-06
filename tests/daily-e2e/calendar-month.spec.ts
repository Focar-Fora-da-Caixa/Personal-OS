import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { credentialContext, digest, seal } from "../../src/features/calendar/crypto";
import { CALENDAR_SCOPES } from "../../src/features/calendar/provider";
import { dayLabel } from "../../src/features/daily/domain";

test("calendar month: real read path, day selection, keyboard, overflow, navigation and list view", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), connection = randomUUID(), token = randomUUID(), calendarId = "monthly_calendar_test";
  try {
    await db.insert(s.user).values({ id: owner, name: "Monthly Calendar", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: "monthly-test-owner" });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleConnections).values({ id: connection, userId: owner, subject: "monthly-test-owner", state: "active", generation: 1, version: 1, scopes: CALENDAR_SCOPES, accessToken: seal(TEST_SECRET, credentialContext(owner, connection, 1, "access"), "calendar-month-test-token"), expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleCalendarSelections).values({ connectionId: connection, calendarId, calendarKey: digest(calendarId), title: "Calendário de teste", color: "#002fa7" });
    const cookie = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: cookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/calendar?provider=google&date=2026-12-05");
    await expect(page.getByRole("heading", { name: "dezembro de 2026", exact: true })).toBeVisible();
    const table = page.getByRole("table", { name: "Calendário mensal de 2026-12", exact: true });
    await expect(table.getByRole("button")).toHaveCount(35);
    const day = (date: string, count: number) => table.getByRole("button", { name: `${dayLabel(date)} · ${count} ${count === 1 ? "compromisso" : "compromissos"}`, exact: true });
    await expect(day("2026-12-05", 6)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".calendar-selected-day .calendar-events > li")).toHaveCount(6);
    await expect(table.getByText("+3", { exact: true })).toBeVisible();
    await day("2026-12-05", 6).focus(); await page.keyboard.press("ArrowRight"); await expect(day("2026-12-06", 2)).toBeFocused(); await page.keyboard.press("Enter");
    await expect(page.locator(".calendar-selected-day .calendar-events > li")).toHaveCount(2);
    await expect(page.locator(".calendar-selected-day")).toContainText("00:00 – 01:00");
    await day("2026-12-07", 0).click(); await expect(page.locator(".calendar-selected-day")).toContainText("Sem compromissos neste dia.");
    await day("2026-12-30", 1).click(); await expect(page.locator(".calendar-selected-day")).toContainText("Revisão do mês de teste");
    await day("2026-12-05", 6).click();
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: info.outputPath(`calendar-month-${width}.png`), fullPage: true });
    }
    await page.getByRole("link", { name: "Próximo", exact: true }).click(); await expect(page.getByRole("heading", { name: "janeiro de 2027", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Anterior", exact: true }).click(); await expect(table).toBeVisible();
    await page.getByRole("link", { name: "Lista", exact: true }).click(); await expect(page.locator(".calendar-days > .calendar-day")).toHaveCount(7); await expect(table).not.toBeVisible();
    await page.getByRole("link", { name: "Mês", exact: true }).click(); await expect(table).toBeVisible();
    await expect(page.getByRole("button", { name: "Criar evento", exact: true })).toHaveCount(0);
  } finally {
    for (const table of [s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(s.user).where(eq(s.user.id, owner)); await client.end();
  }
});
