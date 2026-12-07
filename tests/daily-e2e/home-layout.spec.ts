import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { homeWidgetIds, homeWidgetLabels } from "../../src/features/home/domain";

test("Home layout: hide, order, widths, mobile, restore, draft/conflict guards and account privacy", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], task = randomUUID(); let seeded = false;
  async function signIn(owner: string) {
    const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.clearCookies(); await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
  }
  try {
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Home UI", email: id + "@example.com", emailVerified: true }))); seeded = true;
    await db.insert(s.account).values(owners.map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId })));
    await db.insert(s.preferences).values(owners.map(userId => ({ userId, nickname: "Teste", mobileFavorites: ["/finance", "/daily"] })));
    await db.insert(s.tasks).values({ id: task, userId: owners[0], title: "Tarefa preservada" });
    await signIn(owners[0]); await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/");
    await expect(page.getByRole("region", { name: "Evolução pessoal", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Personalizar", exact: true }).click(); await expect(page).toHaveURL(/\/settings\/home$/);
    await expect(page.locator(".home-layout-list > li")).toHaveCount(homeWidgetIds.length);
    for (const id of homeWidgetIds.filter(id => !["habits", "progression"].includes(id))) await page.getByRole("checkbox", { name: "Mostrar " + homeWidgetLabels[id], exact: true }).uncheck();
    for (let index = 0; index < 7; index++) await page.getByRole("button", { name: "Mover Hábitos de hoje para cima", exact: true }).click();
    await expect(page.locator(".home-layout-list > li").first()).toHaveAttribute("data-home-setting", "habits");
    await page.getByLabel("Largura de Hábitos de hoje", { exact: true }).selectOption("half"); await page.getByLabel("Largura de Evolução pessoal", { exact: true }).selectOption("half");
    await page.getByRole("button", { name: "Salvar Home", exact: true }).click(); await expect(page.getByText("Home salva.", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Voltar ao início", exact: true }).click();
    await expect(page.locator("[data-home-widget]")).toHaveCount(2);
    expect(await page.locator("[data-home-widget]").evaluateAll(nodes => nodes.map(node => node.getAttribute("data-home-widget")))).toEqual(["habits", "progression"]);
    await expect(page.locator(".home-agenda")).toHaveCount(0); await expect(page.locator(".values-strip")).toHaveCount(0); await expect(page.locator(".capture-form")).toHaveCount(0);
    await page.setViewportSize({ width: 1280, height: 900 }); const habits = page.locator('[data-home-widget="habits"]'), progression = page.locator('[data-home-widget="progression"]');
    let first = await habits.boundingBox(), second = await progression.boundingBox(); expect(Math.abs(first!.y - second!.y)).toBeLessThan(2); expect(first!.x).toBeLessThan(second!.x);
    await page.screenshot({ path: info.outputPath("home-custom-desktop.png"), fullPage: false });
    await page.setViewportSize({ width: 390, height: 844 }); first = await habits.boundingBox(); second = await progression.boundingBox(); expect(second!.y).toBeGreaterThan(first!.y); expect(Math.abs(first!.x - second!.x)).toBeLessThan(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.screenshot({ path: info.outputPath("home-custom-mobile.png"), fullPage: false });
    await page.getByRole("link", { name: "Personalizar", exact: true }).click();
    await page.getByRole("checkbox", { name: "Mostrar Hábitos de hoje", exact: true }).uncheck(); await page.getByRole("checkbox", { name: "Mostrar Evolução pessoal", exact: true }).uncheck();
    await page.getByRole("button", { name: "Salvar Home", exact: true }).click(); await expect(page.getByText("Home salva.", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Voltar ao início", exact: true }).click(); await expect(page.getByRole("heading", { name: "Sua Home está livre.", exact: true })).toBeVisible(); await expect(page.getByRole("link", { name: "Escolher blocos", exact: true })).toBeVisible();
    const [preserved] = await db.select().from(s.tasks).where(eq(s.tasks.id, task)); expect(preserved.title).toBe("Tarefa preservada");
    await page.getByRole("link", { name: "Escolher blocos", exact: true }).click();
    const stale = await context.newPage(); await stale.goto("/settings/home");
    await page.getByRole("button", { name: "Restaurar padrão", exact: true }).click(); page.once("dialog", dialog => dialog.dismiss());
    await page.getByRole("link", { name: "Voltar ao início", exact: true }).click(); await expect(page).toHaveURL(/\/settings\/home$/);
    await expect(page.getByRole("checkbox", { name: "Mostrar Seus valores", exact: true })).toBeChecked();
    await page.getByRole("button", { name: "Salvar Home", exact: true }).click(); await expect(page.getByText("Home salva.", { exact: true })).toBeVisible();
    await stale.getByRole("checkbox", { name: "Mostrar Evolução pessoal", exact: true }).check(); await stale.getByRole("button", { name: "Salvar Home", exact: true }).click();
    await expect(stale.getByText(/Suas preferências mudaram em outra aba/)).toBeVisible(); expect(JSON.parse(await stale.locator('input[name="layout"]').inputValue()).widgets.find((widget: { id: string }) => widget.id === "progression").visible).toBe(true); await expect(stale.getByRole("checkbox", { name: "Mostrar Evolução pessoal", exact: true })).toBeChecked(); await stale.close({ runBeforeUnload: false });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole("checkbox", { name: "Mostrar Seus valores", exact: true })).toHaveCSS("appearance", "none");
    await page.screenshot({ path: info.outputPath("home-layout-editor-mobile.png"), fullPage: true });
    await page.getByRole("link", { name: "Voltar ao início", exact: true }).click(); await expect(page.locator(".values-strip")).toBeVisible(); await expect(page.locator(".home-agenda")).toBeVisible();
    const [prefs] = await db.select().from(s.preferences).where(eq(s.preferences.userId, owners[0])); expect(prefs.nickname).toBe("Teste"); expect(prefs.mobileFavorites).toEqual(["/finance", "/daily"]);
    await signIn(owners[1]); await page.goto("/"); await expect(page.locator(".values-strip")).toBeVisible(); const [other] = await db.select().from(s.preferences).where(eq(s.preferences.userId, owners[1])); expect(other.homeLayout).toBeNull();
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.tasks, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
