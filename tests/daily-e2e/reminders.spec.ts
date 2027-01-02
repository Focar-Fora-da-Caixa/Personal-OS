import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("reminders: explicit browser opt-in, account validation, saved categories, responsive layout and revoke", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), token = randomUUID(), endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  try {
    await db.insert(s.user).values({ id: owner, name: "Reminder UI", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Teste" });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await context.grantPermissions(["notifications"], { origin: "http://127.0.0.1:3100" });
    // Exercise the actual registration route with an inert browser subscription, no external Push calls.
    await page.addInitScript(fakeEndpoint => {
      let registered = false;
      const fake = { endpoint: fakeEndpoint, toJSON: () => ({ endpoint: fakeEndpoint, keys: { p256dh: "a".repeat(87), auth: "b".repeat(22) } }), unsubscribe: async () => { registered = false; return true; } };
      Object.defineProperty(PushManager.prototype, "getSubscription", { value: async () => registered ? fake : null });
      Object.defineProperty(PushManager.prototype, "subscribe", { value: async () => { registered = true; return fake; } });
    }, endpoint);
    await page.goto("/settings/reminders");
    expect(await page.request.post("/api/reminders/subscriptions", { data: {} }).then(response => response.status())).toBe(401);
    const activate = page.getByRole("button", { name: "Ativar lembretes", exact: true });
    await expect(activate).toBeEnabled();
    expect((await db.select().from(s.reminderDevices).where(eq(s.reminderDevices.userId, owner))).length).toBe(0);
    await page.getByLabel("Nome do dispositivo").fill("Meu teste");
    await page.getByLabel("Tarefas com horário planejado").check();
    await activate.click();
    await expect(page.getByText("Lembretes salvos neste dispositivo.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Salvar lembretes", exact: true })).toBeVisible();
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.scrollTo(0, 0); });
    const [device] = await db.select().from(s.reminderDevices).where(eq(s.reminderDevices.userId, owner));
    expect(device.tasks).toBe(true);
    expect(device.subscription).not.toContain(endpoint);
    const worker = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.scriptURL);
    expect(worker).toContain("/reminders-sw.js");
    for (const width of [1440, 390]) for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(value => { document.documentElement.dataset.theme = value; }, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath(`reminders-${width}-${theme}.png`), fullPage: true, animations: "disabled" });
    }
    await page.getByRole("button", { name: "Desativar Meu teste", exact: true }).click();
    await expect(page.getByText("Dispositivo removido.")).toBeVisible();
    expect((await db.select().from(s.reminderDevices).where(eq(s.reminderDevices.userId, owner))).length).toBe(0);
  } finally {
    try { for (const table of [s.reminderDevices, s.preferences, s.account, s.session]) await db.delete(table).where(eq(table.userId, owner)); await db.delete(s.user).where(eq(s.user.id, owner)); } finally { await client.end(); }
  }
});
