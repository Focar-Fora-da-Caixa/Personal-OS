import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { exportPlanCsv, parsePlanCsv } from "../../src/features/finance/plan/domain";

test("monthly plan: preview, confirmed import, editable matrix, CSV export and isolated details", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost","127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const a = randomUUID(), b = randomUUID(), token = randomUUID();
  try {
    await db.insert(s.user).values([a,b].map(id => ({ id, name: "Teste de planejamento", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.account).values({ id: randomUUID(), userId: a, providerId: "google", accountId: randomUUID() });
    await db.insert(s.session).values({ id: randomUUID(), userId: a, token, expiresAt: new Date(Date.now()+3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    const expense = { key: "expense-test", groupName: "Casa de teste", name: "Aluguel de teste", kind: "expense" as const, month: "2026-12", amountMinor: "60000", dueOn: "2026-12-05", paid: true, expectedVersion: 0 };
    const csv = exportPlanCsv([expense, { ...expense, month: "2027-01", dueOn: "2027-01-05", paid: false }, { ...expense, key: "income-test", groupName: "", name: "Receita de teste", kind: "income", amountMinor: "100000", paid: false }]);
    await page.goto("/finance/plan?from=2026-12"); await expect(page.getByRole("heading", { name: "Planejamento financeiro.", exact: true })).toBeVisible();
    await page.getByLabel("Arquivo CSV do planejamento", { exact: true }).setInputFiles({ name: "teste.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await page.getByRole("button", { name: "Conferir antes de importar", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Confira a importação.", exact: true })).toBeVisible();
    expect((await db.select().from(s.financePlanValues).where(eq(s.financePlanValues.userId, a))).length).toBe(0);
    await expect(page.getByText("2 novos itens · 3 novos valores · 0 alterações · 0 sem mudança.", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Confirmar importação do planejamento", exact: true }).click();
    await expect(page.getByText("Planejamento importado. Os saldos das contas foram preservados.", { exact: true })).toBeVisible();
    await page.goto("/finance/plan?from=2026-12"); await expect(page.locator(".plan-matrix tfoot tr").filter({ hasText: "Restante previsto" })).toContainText("R$ 400,00");
    const cell = page.getByRole("link", { name: "Editar Aluguel de teste, dez. de 26", exact: true });
    await expect(cell).toContainText("Pago informado"); await cell.click();
    await page.getByLabel("Valor planejado em reais", { exact: true }).fill("650,00"); await page.getByRole("button", { name: "Salvar mês", exact: true }).click();
    await expect(page.locator(".plan-matrix tfoot tr").filter({ hasText: "Restante previsto" })).toContainText("R$ 350,00");
    const response = await context.request.get("/api/finance/plan/export"); expect(response.status()).toBe(200);
    const exported = parsePlanCsv(await response.text()); expect(exported.find(r => r.key === "expense-test" && r.month === "2026-12")?.expectedVersion).toBe(2);
    expect((await db.select().from(s.financeTransactions).where(eq(s.financeTransactions.userId, a))).length).toBe(0);
    for (const width of [1280,390]) { await page.setViewportSize({ width, height: 1000 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); await page.evaluate(async () => { window.scrollTo(0,0); await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); }); await page.screenshot({ path: info.outputPath(`plan-${width}.png`), fullPage: false }); }
    await page.getByRole("button", { name: "Recolher Casa de teste", exact: true }).click(); await expect(cell).toHaveCount(0);
    await page.goto("/finance/plan?from=2026-12"); await page.getByLabel("Nome do item", { exact: true }).fill("Item vazio de teste"); await page.getByRole("button", { name: "Criar item", exact: true }).click();
    await expect(page.getByText("Item criado. Escolha um mês na grade para preencher o valor.", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Editar Item vazio de teste, dez. de 26", exact: true }).click(); await page.getByText("Editar nome e grupo", { exact: true }).click();
    await page.getByLabel("Grupo (opcional)", { exact: true }).fill("Grupo alterado"); await page.getByRole("button", { name: "Salvar item", exact: true }).click(); await expect(page.getByText("Nome e grupo atualizados em todos os meses.", { exact: true })).toBeVisible();
    page.once("dialog", dialog => dialog.accept()); await page.getByRole("button", { name: "Remover item vazio", exact: true }).click(); await expect(page.getByRole("heading", { name: "Planejamento financeiro.", exact: true })).toBeVisible();
    const foreign = randomUUID(); await db.insert(s.financePlanLines).values({ id: foreign, userId: b, externalKey: "private", name: "Item privado B", groupName: "", kind: "expense" });
    await page.goto(`/finance/plan/${foreign}?month=2026-12`); await expect(page.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
  } finally {
    for (const owner of [a,b]) { for (const table of [s.financePlanImports,s.financePlanValues,s.financePlanLines,s.financeCategories,s.personalValues,s.areas]) await db.delete(table).where(eq(table.userId, owner)); await db.delete(s.user).where(eq(s.user.id, owner)); }
    await client.end();
  }
});
