import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { serializeSignedCookie } from "better-call";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("contextual help: clean screens, keyboard, touch, dismissal and no accidental form submission", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID();
  try {
    await db.insert(s.user).values({ id: owner, name: "UI Help", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: randomUUID() });
    const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const cookie = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: cookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/");
    await page.getByRole("button", { name: "Agora não", exact: true }).click();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Reload can restore the previous button focus; start this keyboard flow explicitly.
    const skip = page.getByRole("link", { name: "Pular para o conteúdo", exact: true });
    await skip.focus(); await expect(skip).toBeFocused(); await expect(skip).toBeVisible();
    await page.keyboard.press("Enter");
    await page.getByRole("heading", { level: 1 }).click();
    await expect(page.getByText("Próximas entregas", { exact: true })).toHaveCount(0);
    await page.screenshot({ path: info.outputPath("home-clean-desktop.png"), fullPage: true });
    await page.goto("/finance/accounts");
    const trigger = page.getByRole("button", { name: "Ajuda: Saldo inicial", exact: true });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await trigger.focus(); await page.keyboard.press("Enter");
    const help = page.getByRole("dialog", { name: "Ajuda: Saldo inicial", exact: true });
    await expect(help).toBeVisible(); await expect(help).toContainText("saldo inicial pode ser negativo");
    await page.keyboard.press("Escape"); await expect(help).not.toBeVisible(); await expect(trigger).toBeFocused();
    await trigger.click(); await help.getByRole("button", { name: "Fechar ajuda", exact: true }).click(); await expect(help).not.toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 }); await trigger.click(); await expect(help).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await page.screenshot({ path: info.outputPath("help-mobile.png"), fullPage: false });
    await page.getByRole("heading", { name: "Contas", exact: true }).click(); await expect(help).not.toBeVisible();
    expect((await db.select().from(s.financeAccounts).where(eq(s.financeAccounts.userId, owner))).length).toBe(0);
    await db.update(s.preferences).set({ theme: "dark" }).where(eq(s.preferences.userId, owner));
    await page.setViewportSize({ width: 1280, height: 900 }); await page.reload(); await trigger.click(); await expect(help).toBeVisible();
    await page.screenshot({ path: info.outputPath("help-dark-desktop.png"), fullPage: false });
    await page.goto("/calendar?provider=icloud");
    await page.getByRole("button", { name: "Ajuda: Senha específica do app", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Ajuda: Senha específica do app", exact: true }).getByRole("link")).toHaveAttribute("href", "https://account.apple.com/");
    await page.goto("/settings"); await expect(page.getByRole("link", { name: "Google Sheets", exact: true })).toBeVisible();
    await expect(page.getByText("Arquivos e planilhas chegam nas próximas entregas.", { exact: true })).toHaveCount(0);
  } finally {
    for (const table of [s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(s.user).where(eq(s.user.id, owner)); await client.end();
  }
});
