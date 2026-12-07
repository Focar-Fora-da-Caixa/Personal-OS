import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn, shiftDate } from "../../src/features/daily/domain";
import { startOfWeek } from "../../src/features/planning/domain";
import { defaultHomeLayout } from "../../src/features/home/domain";

test("Home optional summaries: legacy layout, source labels, priorities, live completion, mobile and empty account", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], account = randomUUID(), incomeCategory = randomUUID(), expenseCategory = randomUUID(), task = randomUUID(), plan = randomUUID();
  const today = todayIn("America/Sao_Paulo"), startsOn = startOfWeek(today, 0), hidden = { ...defaultHomeLayout(), widgets: defaultHomeLayout().widgets.map(widget => ({ ...widget, visible: false })) };
  let seeded = false;
  async function signIn(userId: string) {
    const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.clearCookies(); await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
  }
  try {
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Home summary", email: id + "@example.com", emailVerified: true }))); seeded = true;
    await db.insert(s.account).values(owners.map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId })));
    await db.insert(s.preferences).values(owners.map(userId => ({ userId, nickname: "Teste", weekStartsOn: 0, homeLayout: { ...hidden, widgets: hidden.widgets.filter(widget => !["finance", "weekly"].includes(widget.id)) } })));
    await db.insert(s.financeAccounts).values({ id: account, userId: owners[0], name: "Conta de teste", kind: "checking", openingDate: today, openingBalanceMinor: "0" });
    await db.insert(s.financeCategories).values([{ id: incomeCategory, userId: owners[0], name: "Receita teste", kind: "income" }, { id: expenseCategory, userId: owners[0], name: "Despesa teste", kind: "expense" }]);
    await db.insert(s.financeTransactions).values([{ id: randomUUID(), userId: owners[0], accountId: account, categoryId: incomeCategory, description: "Receita do app", kind: "income", status: "settled", occurredOn: today, settledOn: today, amountMinor: "200000" }, { id: randomUUID(), userId: owners[0], accountId: account, categoryId: expenseCategory, description: "Despesa do app", kind: "expense", status: "settled", occurredOn: today, settledOn: today, amountMinor: "75000" }]);
    await db.insert(s.tasks).values({ id: task, userId: owners[0], title: "Prioridade real da semana", status: "todo", scheduledDate: today });
    await db.insert(s.weeklyPlans).values({ id: plan, userId: owners[0], startsOn, endsOn: shiftDate(startsOn, 6), weekStartsOn: 0, notes: "Consolidar o que importa." });
    await db.insert(s.weeklyPriorities).values({ userId: owners[0], planId: plan, taskId: task, slot: 1 });
    await db.insert(s.googleSheetBindings).values({ userId: owners[0], spreadsheetId: "sheet-summary-test", title: "Planilha original", sheetId: 0, sheetTitle: "Principal" });
    await signIn(owners[0]); await page.goto("/"); await expect(page.locator(".home-finance")).toHaveCount(0); await expect(page.locator(".home-weekly-focus")).toHaveCount(0);
    await page.getByRole("link", { name: "Personalizar", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "Mostrar Resumo financeiro", exact: true })).not.toBeChecked(); await expect(page.getByRole("checkbox", { name: "Mostrar Foco da semana", exact: true })).not.toBeChecked();
    await page.getByRole("checkbox", { name: "Mostrar Resumo financeiro", exact: true }).check(); await page.getByRole("checkbox", { name: "Mostrar Foco da semana", exact: true }).check(); await page.getByRole("button", { name: "Salvar Home", exact: true }).click(); await expect(page.getByText("Home salva.", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Voltar ao início", exact: true }).click();
    const finance = page.getByRole("region", { name: "Resumo financeiro", exact: true }), weekly = page.getByRole("region", { name: "Foco da semana", exact: true });
    await expect(finance).toContainText("Lançamentos do app"); await expect(finance).toContainText("R$ 2.000,00"); await expect(finance).toContainText("R$ 750,00"); await expect(finance).toContainText("R$ 1.250,00"); await expect(finance.getByRole("link", { name: "Ver planilha Google", exact: true })).toHaveAttribute("href", "/finance/sheets/view");
    await expect(weekly).toContainText("Consolidar o que importa."); await expect(weekly).toContainText("0 de 1 prioridade concluída."); await weekly.getByRole("link", { name: /Prioridade real da semana/ }).click();
    await page.getByRole("button", { name: "Concluir Prioridade real da semana", exact: true }).click(); await expect(page.getByRole("button", { name: "Reabrir Prioridade real da semana", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.goto("/"); await expect(weekly).toContainText("1 de 1 prioridade concluída.");
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => scrollTo(0, 0)); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.screenshot({ path: info.outputPath("home-summaries-mobile.png"), fullPage: true });
    await weekly.getByRole("link", { name: "Abrir semana", exact: true }).click(); await expect(page).toHaveURL(new RegExp("/weekly\\?date=" + startsOn));
    await db.update(s.preferences).set({ homeLayout: { ...hidden, widgets: hidden.widgets.map(widget => ({ ...widget, visible: ["finance", "weekly"].includes(widget.id) })) } }).where(eq(s.preferences.userId, owners[1]));
    await signIn(owners[1]); await page.goto("/");
    await expect(finance).toContainText("Sem lançamentos do app neste mês."); await expect(finance).not.toContainText("R$ 2.000,00"); await expect(finance.getByRole("link", { name: "Ver planilha Google", exact: true })).toHaveCount(0); await expect(weekly).toContainText("Defina o foco desta semana."); await expect(weekly).not.toContainText("Prioridade real");
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.weeklyPriorities, s.weeklyPlans, s.taskEvents, s.tasks, s.financeEvents, s.financeTransactions, s.financeCategories, s.financeAccounts, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
