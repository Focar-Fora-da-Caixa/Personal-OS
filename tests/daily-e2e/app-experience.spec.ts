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

test("app: check habits, combined provider reads, Home events, mobile navigation and install metadata", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const stranger = randomUUID(), strangerToken = randomUUID(), owner = randomUUID(), google = randomUUID(), apple = randomUUID(), token = randomUUID();
  const calendarId = "monthly_calendar_test", appleCalendar = "https://caldav.icloud.com/combined/calendars/personal/";
  try {
    await db.insert(s.user).values({ id: owner, name: "App Experience", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleConnections).values({ id: google, userId: owner, subject: owner, state: "active", generation: 1, version: 1, scopes: CALENDAR_SCOPES, accessToken: seal(TEST_SECRET, credentialContext(owner, google, 1, "access"), "calendar-combined-test-token"), expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleCalendarSelections).values({ connectionId: google, calendarId, calendarKey: digest(calendarId), title: "Trabalho", color: "#002fa7" });
    await db.insert(s.icloudConnections).values({ id: apple, userId: owner, email: "apple@example.com", state: "active", generation: 1, version: 1, credentials: seal(TEST_SECRET, credentialContext(owner, apple, 1, "icloud:credentials"), JSON.stringify({ email: "apple@example.com", password: "aaaa-bbbb-cccc-dddd", homeUrl: "https://caldav.icloud.com/combined/calendars/" })) });
    await db.insert(s.icloudCalendarSelections).values({ connectionId: apple, calendarId: appleCalendar, calendarKey: digest(appleCalendar), title: "Pessoal", color: "#448844" });
    const cookie = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: cookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/calendar");
    const selected = page.locator(".calendar-selected-day");
    await expect(selected).toContainText("Compromisso Apple integrado");
    await expect(selected).toContainText("Compromisso Google integrado");
    await expect(selected).toContainText("Pessoal · iCloud");
    await expect(selected).toContainText("Trabalho · Google");
    await page.getByRole("link", { name: "Dia", exact: true }).click();
    await expect(page.locator(".calendar-time-event")).toHaveCount(2);
    for (const path of ["/daily", "/weekly"]) {
      await page.goto(path); const agenda = page.locator(".planning-agenda");
      await expect(agenda).toContainText("Compromisso Apple integrado"); await expect(agenda).toContainText("Compromisso Google integrado");
      await expect(agenda).toContainText("Pessoal · iCloud"); await expect(agenda).toContainText("Trabalho · Google");
    }
    await page.goto("/calendar");
    await page.getByRole("link", { name: "Google Calendar", exact: true }).click();
    await expect(selected).toContainText("Compromisso Google integrado");
    await expect(selected).not.toContainText("Compromisso Apple integrado");
    await page.goto("/");
    await expect(page.locator(".home-agenda")).toContainText("Compromisso Apple integrado");
    await expect(page.locator(".home-agenda")).toContainText("Compromisso Google integrado");
    await db.update(s.icloudConnections).set({ state: "needs_reauth" }).where(eq(s.icloudConnections.id, apple));
    await page.goto("/calendar");
    await expect(page.locator("section[role=alert]")).toContainText("Agenda incompleta");
    await expect(selected).toContainText("Compromisso Google integrado");
    await page.goto("/daily"); await expect(page.locator(".planning-agenda")).toContainText("Agenda incompleta."); await expect(page.locator(".planning-agenda")).toContainText("Compromisso Google integrado");
    await db.update(s.icloudConnections).set({ state: "active" }).where(eq(s.icloudConnections.id, apple));
    await page.goto("/habits");
    await expect(page.getByLabel("Como registrar", { exact: true })).toHaveValue("check");
    await page.getByLabel("Nome do hábito").fill("Meditar com check");
    await page.getByRole("button", { name: "Criar hábito", exact: true }).click();
    const check = () => page.getByRole("checkbox", { name: /Meditar com check/ });
    await expect(check()).not.toBeChecked();
    await check().click(); await expect(check()).toBeChecked();
    await page.reload(); await expect(check()).toBeChecked();
    await check().press("Space"); await expect(check()).not.toBeChecked();
    await expect.poll(async () => (await db.select().from(s.habitLogs).where(eq(s.habitLogs.userId, owner)))[0]?.quantity).toBe("0.000000");
    await page.getByLabel("Como registrar", { exact: true }).selectOption("count");
    await expect(page.getByLabel("Meta por dia", { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const quick = page.getByRole("navigation", { name: "Navegação rápida", exact: true });
    await expect(quick.getByRole("link")).toHaveCount(4);
    await expect(page.getByRole("link", { name: "Finanças", exact: true })).not.toBeVisible();
    const more = page.getByRole("button", { name: "Mais opções", exact: true });
    await more.click(); await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).not.toBeVisible(); await expect(more).toBeFocused();
    await more.click(); await page.getByRole("dialog").getByRole("link", { name: "Agenda", exact: true }).click();
    await expect(page).toHaveURL(/\/calendar/); await expect(page.getByRole("dialog")).not.toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: info.outputPath("combined-calendar-mobile.png"), fullPage: false });
    await more.click(); await page.setViewportSize({ width: 1280, height: 900 }); await expect(page.getByRole("dialog")).not.toBeVisible();
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
    await expect(page.locator('meta[name="mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
    expect((await (await page.request.get("/manifest.webmanifest")).json()).display).toBe("standalone");
    await context.clearCookies(); await expect((await page.request.get("/api/v1/me")).status()).toBe(401);
    await db.insert(s.user).values({ id: stranger, name: "Other Owner", email: `${stranger}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: stranger, providerId: "google", accountId: stranger });
    await db.insert(s.session).values({ id: randomUUID(), userId: stranger, token: strangerToken, expiresAt: new Date(Date.now() + 3600000) });
    const otherCookie = await serializeSignedCookie("better-auth.session_token", strangerToken, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: otherCookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/"); await expect(page.locator(".home-agenda")).not.toContainText("Compromisso Apple integrado"); await expect(page.locator(".home-agenda")).not.toContainText("Compromisso Google integrado");
    for (const path of ["/daily", "/weekly"]) { await page.goto(path); await expect(page.locator(".planning-agenda")).not.toContainText("Compromisso Apple integrado"); await expect(page.locator(".planning-agenda")).not.toContainText("Compromisso Google integrado"); }
    await page.goto("/calendar"); await expect(page.getByRole("heading", { name: "Conectar agendas", exact: true })).toBeVisible();
    await page.goto("/habits"); await expect(page.getByRole("heading", { name: "Meditar com check", exact: true })).toHaveCount(0);
  } finally {
    for (const userId of [owner, stranger]) {
    for (const table of [s.habitLogs, s.habitSchedules, s.habits, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
    await db.delete(s.user).where(eq(s.user.id, userId)); } await client.end();
  }
});
