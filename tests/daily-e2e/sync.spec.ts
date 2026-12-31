import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { credentialContext, digest, seal } from "../../src/features/calendar/crypto";
import { CALENDAR_SCOPES } from "../../src/features/calendar/provider";

test("sync: protected job, connection warnings, recovered source and responsive settings", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = `zz-sync-ui-${randomUUID().slice(0, 24)}`, token = randomUUID(), connection = randomUUID();
  try {
    await db.insert(s.user).values({ id: owner, name: "Sync UI test", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Teste" });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleConnections).values({ id: connection, userId: owner, subject: owner, state: "active", generation: 1, version: 1, scopes: CALENDAR_SCOPES, accessToken: seal(TEST_SECRET, credentialContext(owner, connection, 1, "access"), "calendar-write-test-token"), expiresAt: new Date(Date.now()+3600000) });
    await db.insert(s.googleCalendarSelections).values({ connectionId: connection, calendarKey: digest("missing-calendar"), calendarId: "missing-calendar", title: "Indisponível" });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    const endpoint = "/api/internal/sync?after=zz-sync-ui-";
    expect((await page.request.post(endpoint)).status()).toBe(401);
    const headers = { Authorization: `Bearer ${TEST_SECRET}-scheduler` };
    expect((await page.request.post(endpoint, { headers })).status()).toBe(200);
    await page.goto("/settings/sync");
    await expect(page.getByText("Confira a atualização de Google Calendar.")).toBeVisible();
    await expect(page.getByText("Atenção na última verificação", { exact: false })).toBeVisible();
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const theme of ["light", "dark"]) {
        await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
        await page.screenshot({ path: info.outputPath(`sync-${width}-${theme}.png`), fullPage: true, animations: "disabled" });
      }
    }
    await db.delete(s.googleCalendarSelections).where(eq(s.googleCalendarSelections.connectionId, connection));
    await db.insert(s.googleCalendarSelections).values({ connectionId: connection, calendarKey: digest("write_calendar_test"), calendarId: "write_calendar_test", title: "Disponível" });
    expect((await page.request.post(endpoint, { headers })).status()).toBe(200);
    await page.reload();
    await expect(page.getByText("Última verificação OK", { exact: false })).toBeVisible();
    await expect(page.getByText("Confira a atualização de Google Calendar.")).toHaveCount(0);
  } finally {
    try {
      for (const table of [s.syncObservations, s.googleConnections, s.preferences, s.account, s.session]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    } finally { await client.end(); }
  }
});
