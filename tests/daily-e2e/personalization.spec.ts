import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { AppLoading } from "../../src/components/layout/app-loading";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { greeting } from "../../src/features/experience/domain";

test("personalization: existing/new accounts, nickname, ordered favorites, motion and loading", async ({ page, context }, info) => {
  test.setTimeout(60000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()];
  async function signIn(index: number) {
    const userId = owners[index], token = randomUUID();
    await db.insert(s.session).values({ id: randomUUID(), userId, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.clearCookies(); await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
  }
  try {
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Existing User", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.account).values(owners.map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId })));
    // Existing account with preferences from before 0015; new account bootstraps normally.
    await db.insert(s.preferences).values({ userId: owners[0], timezone: "Asia/Tokyo" });
    await signIn(0); await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/");
    const welcome = page.getByRole("dialog", { name: "Como podemos te chamar?", exact: true });
    await expect(welcome).toBeVisible(); await expect(welcome.getByLabel("Apelido", { exact: true })).toBeFocused();
    await welcome.getByLabel("Apelido", { exact: true }).fill("Léo");
    await welcome.getByRole("button", { name: "Salvar apelido", exact: true }).click(); await expect(welcome).not.toBeVisible();
    await expect(page.locator(".home-greeting")).toHaveText(greeting("Léo", "Asia/Tokyo"));
    await page.reload(); await expect(welcome).not.toBeVisible();
    await page.goto("/settings"); await page.getByLabel("Atalho 1", { exact: true }).selectOption("/finance"); await page.getByLabel("Atalho 2", { exact: true }).selectOption("/goals"); await page.getByLabel("Atalho 3", { exact: true }).selectOption(""); await page.getByLabel("Atalho 4", { exact: true }).selectOption("");
    await page.getByRole("button", { name: "Salvar atalhos", exact: true }).click(); await expect(page.getByText("Atalhos salvos.", { exact: true })).toBeVisible();
    const quick = page.getByRole("navigation", { name: "Navegação rápida", exact: true });
    await expect(quick.getByRole("link")).toHaveText(["Finanças", "Metas"]); await expect(quick.getByRole("button", { name: "Mais opções", exact: true })).toBeVisible();
    await page.reload(); await expect(quick.getByRole("link")).toHaveText(["Finanças", "Metas"]);
    await quick.getByRole("link", { name: "Finanças", exact: true }).click(); await expect(page).toHaveURL(/\/finance$/);
    await page.getByRole("button", { name: "Mais opções", exact: true }).click(); await page.getByRole("dialog", { name: "Menu", exact: true }).getByRole("link", { name: "Personalizar atalhos", exact: true }).click(); await expect(page).toHaveURL(/settings#mobile-shortcuts/);
    await page.getByLabel("Apelido", { exact: true }).fill("Leo atualizado"); await page.getByRole("button", { name: "Salvar apelido", exact: true }).click();
    await expect(page.getByText("Apelido salvo.", { exact: true })).toBeVisible(); await page.goto("/"); await expect(page.locator(".home-greeting")).toContainText("Leo atualizado");
    await page.screenshot({ path: info.outputPath("personalized-home-mobile.png"), fullPage: false });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await page.locator(".page-transition").evaluate(node => getComputedStyle(node).animationName)).toBe("none");
    // Show the real loading component without slowing every navigation artificially.
    const skeleton = renderToStaticMarkup(createElement(AppLoading));
    const styles = await page.locator('link[rel="stylesheet"]').evaluateAll(nodes => nodes.map(node => node.outerHTML).join(""));
    await page.setContent(`<html><head>${styles}</head><body><main id="main" class="page-content">${skeleton}</main></body></html>`);
    await expect(page.getByRole("status", { name: "Carregando página", exact: true })).toBeVisible();
    expect(await page.locator(".skeleton").first().evaluate(node => getComputedStyle(node).animationName)).toBe("none");
    await page.screenshot({ path: info.outputPath("loading-mobile.png"), fullPage: false });
    await signIn(1); await page.goto("/"); await expect(welcome).toBeVisible();
    await welcome.getByRole("button", { name: "Agora não", exact: true }).click(); await page.reload(); await expect(welcome).not.toBeVisible();
    await expect(quick.getByRole("link")).toHaveText(["Início", "Meu dia", "Hábitos", "Agenda"]);
    await page.goto("/settings"); await expect(page.locator(".settings-experience").getByLabel("Apelido", { exact: true })).toHaveValue("");
    const [row] = await db.select().from(s.preferences).where(eq(s.preferences.userId, owners[0])); expect(row.nickname).toBe("Leo atualizado"); expect(row.mobileFavorites).toEqual(["/finance", "/goals"]); expect(row.timezone).toBe("Asia/Tokyo");
  } finally {
    for (const owner of owners) {
      for (const table of [s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    }
    await client.end();
  }
});
