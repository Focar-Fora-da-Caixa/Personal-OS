import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("area workspace: open area, linked projects/tasks, pagination, journal and private mobile view", async ({ page, context, browser }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], second = await browser.newContext({ baseURL: "http://127.0.0.1:3100" });
  try {
    for (let i = 0; i < owners.length; i++) {
      const userId = owners[i], token = randomUUID();
      await db.insert(s.user).values({ id: userId, name: "Review Period UI", email: `${userId}@example.com`, emailVerified: true });
      await db.insert(s.account).values({ id: randomUUID(), userId, providerId: "google", accountId: randomUUID() });
      await db.insert(s.session).values({ id: randomUUID(), userId, token, expiresAt: new Date(Date.now() + 3600000) });
      const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
      await (i ? second : context).addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    }

    const area = randomUUID(), project = randomUUID(), task = randomUUID();
    await db.insert(s.areas).values({ id: area, userId: owners[0], sortOrder: 0, code: "business", name: "Estúdio paralelo", description: "Negócio contínuo, com entregas próprias." });
    await db.insert(s.projects).values({ id: project, userId: owners[0], areaId: area, title: "Lançar catálogo", status: "in_progress" });
    await db.insert(s.tasks).values({ id: task, userId: owners[0], areaId: area, projectId: project, title: "Revisar catálogo", status: "todo" });
    await db.insert(s.goals).values(Array.from({ length: 21 }, (_, i) => ({ id: randomUUID(), userId: owners[0], areaId: area, title: `Resultado ${i}` })));
    await db.insert(s.habits).values({ id: randomUUID(), userId: owners[0], areaId: area, name: "Planejar publicações", startedOn: "2026-01-01" });
    await page.goto("/areas");
    await page.getByRole("heading", { name: "Estúdio paralelo", exact: true }).getByRole("link").click();
    await expect(page.getByRole("heading", { name: "Estúdio paralelo", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Lançar catálogo", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Escrever neste contexto", exact: true })).toHaveAttribute("href", `/journal/new?area=${area}`);
    await page.getByRole("navigation", { name: "Registros da área", exact: true }).getByRole("link", { name: /Tarefas/ }).click();
    await expect(page.getByText("Revisar catálogo", { exact: true })).toHaveCount(1);
    await expect(page.getByText("1 em aberto", { exact: true })).toBeVisible();
    await page.getByRole("navigation", { name: "Registros da área", exact: true }).getByRole("link", { name: /Metas/ }).click();
    await expect(page.locator(".area-records li")).toHaveCount(20);
    await page.getByRole("link", { name: "Próxima", exact: true }).click();
    await expect(page.locator(".area-records li")).toHaveCount(1);
    await page.getByRole("navigation", { name: "Registros da área", exact: true }).getByRole("link", { name: /Hábitos/ }).click();
    await expect(page.getByRole("link", { name: "Planejar publicações", exact: true })).toBeVisible();
    const other = await second.newPage(); await other.goto(`/areas/${area}`);
    await expect(other.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/areas/${area}`);
    await expect(page.getByRole("heading", { name: "Estúdio paralelo", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: info.outputPath("area-workspace-mobile.png"), fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: info.outputPath("area-workspace-desktop.png"), fullPage: true });
  } finally {
    await second.close();
    for (const userId of owners) {
      for (const table of [s.taskEvents, s.tasks, s.projectGoals, s.projects, s.goals, s.habits, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    }
    await client.end();
  }
});
