import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { credentialContext, digest, seal } from "../../src/features/calendar/crypto";
import { CALENDAR_SCOPES, CALENDAR_WRITE_SCOPE } from "../../src/features/calendar/provider";

test("Google Calendar writing: opt-in, selection, create/edit, drafts on conflict, removal, privacy and mobile", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), connection = randomUUID(), sessionId = randomUUID(), token = randomUUID();
  try {
    await db.insert(s.user).values({ id: owner, name: "Calendar writer", email: owner + "@example.com", emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Teste", timezone: "America/Sao_Paulo" });
    await db.insert(s.session).values({ id: sessionId, userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleConnections).values({ id: connection, userId: owner, subject: owner, state: "active", generation: 1, version: 1, scopes: CALENDAR_SCOPES, accessToken: seal(TEST_SECRET, credentialContext(owner, connection, 1, "access"), "calendar-write-test-token"), expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleCalendarSelections).values([{ connectionId: connection, calendarId: "write_calendar_test", calendarKey: digest("write_calendar_test"), title: "Calendário editável" }, { connectionId: connection, calendarId: "reader_calendar_test", calendarKey: digest("reader_calendar_test"), title: "Calendário de leitura" }]);
    const cookie = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: cookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/calendar/events/new?date=2026-12-07"); await expect(page.getByRole("button", { name: "Autorizar criação e edição", exact: true })).toBeVisible();
    await db.update(s.googleConnections).set({ scopes: [CALENDAR_SCOPES[0], CALENDAR_WRITE_SCOPE] }).where(eq(s.googleConnections.id, connection));
    await page.reload(); await expect(page.getByLabel("Calendário", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Calendário", { exact: true }).locator("option")).toHaveCount(2);
    await page.getByLabel("Calendário", { exact: true }).selectOption("write_calendar_test"); await page.getByRole("button", { name: "Continuar", exact: true }).click();
    await page.getByLabel("Título do evento", { exact: true }).fill("Evento criado no app"); await page.getByLabel("Início", { exact: true }).fill("2026-12-07T23:30"); await page.getByLabel("Término", { exact: true }).fill("2026-12-08T01:00");
    await page.getByLabel("Local", { exact: true }).fill("Sala de teste"); await page.getByRole("button", { name: "Criar evento", exact: true }).click();
    await expect(page).toHaveURL(/calendar\/events\/edit/); await expect(page.getByRole("status")).toContainText("Evento salvo no Google Calendar.");
    const editUrl = page.url(); await page.reload(); await expect(page.getByLabel("Título do evento", { exact: true })).toHaveValue("Evento criado no app");
    const other = await context.newPage(); await other.goto(editUrl); await expect(other.getByLabel("Título do evento", { exact: true })).toHaveValue("Evento criado no app");
    const reviewedTicket = await page.locator(".calendar-event-form input[name=ticket]").inputValue();
    await page.getByLabel("Dia inteiro", { exact: true }).check(); await page.getByLabel("Último dia", { exact: true }).fill("2026-12-09"); await page.getByLabel("Título do evento", { exact: true }).fill("Evento atualizado no app"); await page.getByRole("button", { name: "Salvar evento", exact: true }).click();
    await expect(page.locator(".calendar-event-form input[name=ticket]")).not.toHaveValue(reviewedTicket);
    await expect(page.getByLabel("Título do evento", { exact: true })).toHaveValue("Evento atualizado no app"); await expect(page.getByLabel("Último dia", { exact: true })).toHaveValue("2026-12-09");
    const allDayTicket = await page.locator(".calendar-event-form input[name=ticket]").inputValue();
    await page.getByLabel("Dia inteiro", { exact: true }).uncheck(); await page.getByLabel("Término", { exact: true }).fill("2026-12-07T10:00"); await page.getByRole("button", { name: "Salvar evento", exact: true }).click();
    await expect(page.locator(".calendar-event-form input[name=ticket]")).not.toHaveValue(allDayTicket); await expect(page.getByLabel("Dia inteiro", { exact: true })).not.toBeChecked();
    await other.getByLabel("Dia inteiro", { exact: true }).check();
    await other.getByLabel("Título do evento", { exact: true }).fill("Rascunho em conflito"); await other.getByRole("button", { name: "Salvar evento", exact: true }).click(); await expect(other.locator("main").getByRole("alert")).toContainText("mudou no Google"); await expect(other.getByLabel("Título do evento", { exact: true })).toHaveValue("Rascunho em conflito");
    await expect(other.getByLabel("Dia inteiro", { exact: true })).toBeChecked();
    await other.close();
    await page.setViewportSize({ width: 390, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); await page.getByRole("heading", { name: "Editar evento", exact: true }).click(); await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({ path: info.outputPath("calendar-edit-mobile.png"), fullPage: true });
    await page.getByText("Excluir evento", { exact: true }).click(); await page.getByRole("checkbox", { name: "Confirmo a exclusão deste evento no Google Calendar.", exact: true }).check(); await page.getByRole("button", { name: "Excluir do Google Calendar", exact: true }).click(); await expect(page.getByRole("status")).toContainText("Evento excluído do Google Calendar.");
    await page.goto(editUrl); await expect(page.locator("main").getByRole("alert")).toBeVisible(); await expect(page.getByLabel("Título do evento", { exact: true })).toHaveCount(0);
    for (const eventId of ["series_write_event", "guest_write_event"]) { await page.goto(`/calendar/events/edit?calendarId=write_calendar_test&eventId=${eventId}`); await expect(page.locator("main").getByRole("alert")).toContainText("Edite este evento no Google Calendar"); }
    await page.goto("/calendar/events/edit?calendarId=unselected_calendar_test&eventId=existing_write_event"); await expect(page.getByLabel("Título do evento", { exact: true })).toHaveCount(0);
    await context.clearCookies(); await page.goto("/calendar/events/edit?calendarId=write_calendar_test&eventId=existing_write_event"); await expect(page).toHaveURL(/login/);
  } finally {
    for (const table of [s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(s.user).where(eq(s.user.id, owner)); await client.end();
  }
});
