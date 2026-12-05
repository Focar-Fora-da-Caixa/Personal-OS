import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { serializeSignedCookie } from "better-call";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("finance: accounts, exact cash summary, transfer cancellation and private details", async ({ page, context }, info) => {
  test.setTimeout(120000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const a = randomUUID(), b = randomUUID(), token = randomUUID();
  try {
    await db.insert(s.user).values([a, b].map(id => ({ id, name: "Teste de finanças", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.account).values({ id: randomUUID(), userId: a, providerId: "google", accountId: randomUUID() });
    await db.insert(s.session).values({ id: randomUUID(), userId: a, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/finance"); await expect(page.getByRole("heading", { name: "Suas finanças.", exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Contas", exact: true }).click();
    const create = page.locator("section").filter({ has: page.getByRole("heading", { name: "Nova conta", exact: true }) });
    await create.getByLabel("Nome da conta", { exact: true }).fill("Conta corrente de teste"); await create.getByLabel("Saldo inicial em reais", { exact: true }).fill("0,00");
    await create.getByRole("button", { name: "Salvar conta", exact: true }).click(); await expect(page.getByRole("heading", { name: "Conta corrente de teste", exact: true })).toBeVisible();
    await expect(create.getByLabel("Nome da conta", { exact: true })).toHaveValue("");
    await create.getByLabel("Nome da conta", { exact: true }).fill("Reserva de teste"); await create.getByRole("checkbox", { name: "Esta conta faz parte da minha reserva", exact: true }).check();
    await create.getByRole("button", { name: "Salvar conta", exact: true }).click(); await expect(page.getByRole("heading", { name: "Reserva de teste", exact: true })).toBeVisible();
    const newEntry = async (kind: "income" | "expense", description: string, value: string, planned = false) => {
      await page.goto("/finance/entries/new");
      await page.getByRole("combobox", { name: "Tipo do lançamento", exact: true }).selectOption(kind);
      if (planned) await page.getByRole("combobox", { name: "Situação", exact: true }).selectOption("planned");
      await page.getByLabel("Descrição do lançamento", { exact: true }).fill(description); await page.getByLabel("Valor em reais", { exact: true }).fill(value);
      await page.getByRole("combobox", { name: "Conta", exact: true }).selectOption({ label: "Conta corrente de teste" });
      await page.getByRole("combobox", { name: "Categoria", exact: true }).selectOption({ label: kind === "income" ? "Salário" : "Alimentação" });
      await page.getByRole("button", { name: "Salvar lançamento", exact: true }).click(); await expect(page).toHaveURL(/\/finance\/entries\/[a-f0-9-]+\?saved=1/);
    };
    await newEntry("income", "Receita de teste", "1.000,00");
    const incomePath = page.url();
    await newEntry("expense", "Despesa de teste", "600,00");
    await page.getByLabel("Valor em reais", { exact: true }).fill("650,00"); await page.getByRole("button", { name: "Salvar lançamento", exact: true }).click();
    await expect(page.getByText("Versão 2 · Corrigido", { exact: true })).toBeVisible();
    await page.getByLabel("Valor em reais", { exact: true }).fill("600,00"); await page.getByRole("button", { name: "Salvar lançamento", exact: true }).click(); await expect(page.getByText("Versão 3 · Corrigido", { exact: true })).toBeVisible();
    await newEntry("expense", "Conta prevista de teste", "200,00", true);
    await page.goto("/finance/transfers"); await page.getByLabel("Descrição da transferência", { exact: true }).fill("Aporte de teste");
    await page.getByRole("combobox", { name: "Conta de origem", exact: true }).selectOption({ label: "Conta corrente de teste" });
    await page.getByRole("combobox", { name: "Conta de destino", exact: true }).selectOption({ label: "Reserva de teste" });
    await page.getByLabel("Valor da transferência em reais", { exact: true }).fill("200,00"); await page.getByRole("button", { name: "Registrar transferência", exact: true }).click();
    await expect(page).toHaveURL(/\/finance\?month=.*notice=transfer/);
    const metric = (label: string) => page.locator(".finance-metrics>div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd");
    await expect(metric("Receitas recebidas")).toHaveText("R$ 1.000,00"); await expect(metric("Despesas pagas")).toHaveText("R$ 600,00"); await expect(metric("Resultado do mês")).toHaveText("R$ 400,00");
    await expect(page.locator(".finance-account-balances li").filter({ hasText: "Reserva de teste" })).toContainText("R$ 200,00");
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 1000 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
      await page.screenshot({ path: info.outputPath(`finance-summary-${width}.png`), fullPage: true });
    }
    const transferRow = page.locator(".finance-entries>li").filter({ hasText: "Transferência enviada" }); await transferRow.getByRole("link", { name: "Ver lançamento", exact: true }).click();
    page.once("dialog", d => d.accept()); await page.getByRole("button", { name: "Cancelar transferência nas duas contas", exact: true }).click();
    await expect(page.getByText("Versão 2 · Cancelado", { exact: true })).toBeVisible(); await page.goto("/finance");
    await expect(metric("Resultado do mês")).toHaveText("R$ 400,00"); await expect(page.locator(".finance-account-balances li").filter({ hasText: "Reserva de teste" })).toContainText("R$ 0,00");
    await page.goto("/finance/budgets");
    await page.getByRole("combobox", { name: "Categoria do orçamento", exact: true }).selectOption({ label: "Alimentação" });
    await page.getByLabel("Limite mensal em reais", { exact: true }).fill("800,00"); await page.getByRole("button", { name: "Salvar orçamento", exact: true }).click();
    const budgetCard = page.locator(".budget-card").filter({ has: page.getByRole("heading", { name: "Alimentação", exact: true }) });
    await expect(budgetCard).toContainText("R$ 600,00"); await expect(budgetCard.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "75");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("finance-budget-mobile.png"), fullPage: true });
    await page.goto("/finance/recurring"); const newRule = page.locator("section").filter({ has: page.getByRole("heading", { name: "Nova série financeira", exact: true }) });
    await newRule.getByLabel("Descrição da série", { exact: true }).fill("Assinatura recorrente de teste");
    await newRule.getByLabel("Valor por ocorrência em reais", { exact: true }).fill("50,00");
    await newRule.getByRole("combobox", { name: "Conta da série", exact: true }).selectOption({ label: "Conta corrente de teste" });
    await newRule.getByRole("combobox", { name: "Categoria da série", exact: true }).selectOption({ label: "Alimentação" });
    await newRule.getByRole("button", { name: "Salvar série financeira", exact: true }).click();
    const ruleCard = page.locator(".financial-rule-card").filter({ has: page.getByRole("heading", { name: "Assinatura recorrente de teste", exact: true }) });
    await expect(ruleCard).toBeVisible();
    const [storedRule] = await db.select().from(s.financeRecurrenceRules).where(eq(s.financeRecurrenceRules.userId, a));
    await page.goto("/finance");
    const [forecast] = await db.select().from(s.financeTransactions).where(eq(s.financeTransactions.recurrenceRuleId, storedRule.id));
    expect(forecast.status).toBe("planned"); expect(forecast.settledOn).toBeNull();
    await expect(metric("Despesas pagas")).toHaveText("R$ 600,00");
    await page.goto("/finance/recurring"); await ruleCard.getByRole("button", { name: "Pausar série", exact: true }).click(); await expect(ruleCard).toContainText("Série pausada");
    await page.setViewportSize({ width: 1280, height: 1000 }); await page.evaluate(async () => { window.scrollTo(0, 0); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); }); await page.screenshot({ path: info.outputPath("finance-recurring-desktop.png"), fullPage: false });
    // A forged detail ID must not reveal another user's transaction.
    const foreignAccount = randomUUID(), foreignCategory = randomUUID(), foreignEntry = randomUUID();
    await db.insert(s.financeAccounts).values({ id: foreignAccount, userId: b, name: "Conta B privada", kind: "cash", openingDate: "2026-01-01", openingBalanceMinor: "0" });
    await db.insert(s.financeCategories).values({ id: foreignCategory, userId: b, name: "Categoria B", kind: "income" });
    await db.insert(s.financeTransactions).values({ id: foreignEntry, userId: b, accountId: foreignAccount, categoryId: foreignCategory, description: "Receita privada B", amountMinor: "100", kind: "income", status: "planned", occurredOn: "2026-12-04" });
    await page.goto(`/finance/entries/${foreignEntry}`); await expect(page.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
    await page.goto(incomePath); await expect(page.getByRole("heading", { name: "Receita de teste", exact: true })).toBeVisible();
  } finally {
    for (const owner of [a, b]) {
      for (const table of [s.financeEvents, s.financeTransactions, s.financeTransfers, s.financeBudgets, s.financeRecurrenceRules, s.financeCategories, s.financeAccounts, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    }
    await client.end();
  }
});
