import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { serializeSignedCookie } from "better-call";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("remove records: confirmation, cancel, stale protection, mobile and dependency feedback", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), task = randomUUID(), account = randomUUID(), category = randomUUID(), budget = randomUUID();
  try {
    await db.insert(s.user).values({ id: owner, name: "Removal UI", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: randomUUID() });
    const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const cookie = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: cookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await db.insert(s.tasks).values({ id: task, userId: owner, title: "Tarefa para remover" });
    await page.goto("/settings/records");
    await expect(page.getByRole("heading", { name: "Tarefas", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Áreas da vida", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Mostrar registros", exact: true })).toHaveCount(0);
    await page.getByRole("combobox", { name: "Tipo de registro" }).selectOption("task");
    await expect(page).toHaveURL(/kind=task$/);
    await expect(page.getByRole("heading", { name: "Áreas da vida", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Remover Tarefa para remover", exact: true })).toBeVisible();
    await page.getByRole("combobox", { name: "Tipo de registro" }).selectOption("all");
    await expect(page).toHaveURL(/settings\/records$/);
    await expect(page.getByRole("heading", { name: "Áreas da vida", exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 900 });
    await page.screenshot({ path: info.outputPath("records-overview-mobile.png"), fullPage: true });
    await page.goto(`/tasks/${task}`);
    await page.getByRole("link", { name: "Remover este registro", exact: true }).last().click();
    await page.getByRole("button", { name: "Remover Tarefa para remover", exact: true }).click();
    const dialog = page.getByRole("dialog"); await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(dialog).not.toBeVisible();
    expect((await db.select().from(s.tasks).where(eq(s.tasks.id, task))).length).toBe(1);
    await page.getByRole("button", { name: "Remover Tarefa para remover", exact: true }).click();
    await dialog.getByRole("button", { name: "Remover definitivamente", exact: true }).click();
    await expect(dialog).toBeVisible(); // Required acknowledgement prevents submission.
    await dialog.getByRole("checkbox").check();
    await db.update(s.tasks).set({ title: "Atualizada em outra aba", version: 2 }).where(eq(s.tasks.id, task));
    await dialog.getByRole("button", { name: "Remover definitivamente", exact: true }).click();
    await expect(dialog.getByRole("status")).toContainText("registro mudou");
    await dialog.getByRole("button", { name: "Cancelar", exact: true }).click();
    await page.reload();
    await page.getByRole("button", { name: "Remover Atualizada em outra aba", exact: true }).click();
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(dialog).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
      await page.screenshot({ path: info.outputPath(`remove-confirmation-${width}.png`), fullPage: true });
    }
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Remover definitivamente", exact: true }).click();
    await expect(page.getByText("Nenhum registro nesta página.", { exact: true })).toBeVisible();
    expect((await db.select().from(s.tasks).where(eq(s.tasks.id, task))).length).toBe(0);
    await db.insert(s.financeAccounts).values({ id: account, userId: owner, name: "Conta", kind: "checking", openingBalanceMinor: "0", openingDate: "2026-01-01" });
    await db.insert(s.financeCategories).values({ id: category, userId: owner, name: "Categoria vinculada", kind: "expense" });
    await db.insert(s.financeBudgets).values({ id: budget, userId: owner, categoryId: category, month: "2026-12-01", amountMinor: "10000" });
    await page.goto(`/settings/records?kind=category&id=${category}`);
    await page.getByRole("button", { name: "Remover Categoria vinculada", exact: true }).click();
    await dialog.getByRole("checkbox").check(); await dialog.getByRole("button", { name: "Remover definitivamente", exact: true }).click();
    await expect(dialog.getByRole("status")).toContainText("registros vinculados");
    expect((await db.select().from(s.financeCategories).where(eq(s.financeCategories.id, category))).length).toBe(1);
  } finally {
    for (const table of [s.financeBudgets, s.financeCategories, s.financeAccounts, s.taskEvents, s.tasks, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(s.user).where(eq(s.user.id, owner)); await client.end();
  }
});
