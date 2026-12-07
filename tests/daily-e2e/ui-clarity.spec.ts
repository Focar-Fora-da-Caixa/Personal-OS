import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn, shiftDate } from "../../src/features/daily/domain";

test("compact Home, mobile capture, semantic states and shared native controls", async ({ page, context }, info) => {
  test.setTimeout(60000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), area = randomUUID(), today = todayIn("America/Sao_Paulo");
  try {
    await db.insert(s.user).values({ id: owner, name: "UI clarity", email: owner + "@example.com", emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Teste", theme: "dark" });
    await db.insert(s.areas).values({ id: area, userId: owner, name: "Teste", code: "custom", sortOrder: 1 });
    await db.insert(s.goals).values([
      { id: randomUUID(), userId: owner, areaId: area, title: "Prazo a revisar", dueDate: shiftDate(today, -1) },
      { id: randomUUID(), userId: owner, areaId: area, title: "Planejar próximo passo", dueDate: shiftDate(today, 30) },
      { id: randomUUID(), userId: owner, areaId: area, title: "Definir um prazo" },
    ]);
    await db.insert(s.tasks).values({ id: randomUUID(), userId: owner, title: "Tarefa atrasada", status: "todo", scheduledDate: shiftDate(today, -1) });
    const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Teste");
    await expect(page.getByRole("heading", { name: "Hoje", exact: true })).toHaveCount(0);
    const journey = page.getByRole("region", { name: "Da intenção à realização", exact: true });
    await expect(journey.locator(".journey-rows>li")).toHaveCount(3);
    await expect(journey.locator(".journey-cards,.score-ring,.pillar-blocks")).toHaveCount(0);
    await expect(journey.getByText("Revisar prazo", { exact: true })).toHaveAttribute("data-tone", "danger");
    await expect(journey.getByText("Objetivo", { exact: true })).toHaveAttribute("data-tone", "warning");
    await page.screenshot({ path: info.outputPath("home-dark-desktop.png"), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    const field = page.getByLabel("Nova tarefa", { exact: true }), add = page.getByRole("button", { name: "Adicionar tarefa", exact: true });
    await field.fill("Captura no celular");
    const inputBox = await field.boundingBox(), buttonBox = await add.boundingBox();
    expect(Math.abs(inputBox!.y - buttonBox!.y)).toBeLessThan(2); expect(buttonBox!.width).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await field.evaluate(element => element.scrollIntoView({ block: "center" }));
    await page.locator(".capture-form").screenshot({ path: info.outputPath("capture-mobile.png") });
    await page.getByRole("heading", { level: 1 }).click(); await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: info.outputPath("home-dark-mobile.png"), fullPage: true });
    await add.click(); await expect(page.getByText("Tarefa salva no Inbox.", { exact: true })).toBeVisible(); await expect(field).toHaveValue("");
    await field.fill("Captura pelo teclado"); await field.press("Enter"); await expect(field).toHaveValue("");
    const captured = (await db.select().from(s.tasks).where(eq(s.tasks.userId, owner))).find(task => task.title === "Captura no celular");
    expect(captured?.status).toBe("inbox"); expect(captured?.scheduledDate).toBeNull();
    await page.goto("/tasks?filter=all");
    const overdue = page.locator(".task-row").filter({ hasText: "Tarefa atrasada" });
    await expect(overdue).toHaveAttribute("data-overdue", "true"); await expect(overdue).toContainText("Atrasada");
    await overdue.getByRole("button", { name: "Concluir Tarefa atrasada", exact: true }).click();
    await expect(overdue.getByRole("button", { name: "Reabrir Tarefa atrasada", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(overdue).toHaveAttribute("data-overdue", "false"); await expect(overdue.locator(".task-meta .status-tone")).toHaveAttribute("data-tone", "success");
    await page.goto("/settings/home");
    const checkbox = page.getByRole("checkbox").first(), select = page.getByRole("combobox").first();
    await expect(checkbox).toHaveCSS("width", "20px"); await expect(checkbox).toHaveCSS("height", "20px"); await expect(select).toHaveCSS("border-radius", "9px");
    await checkbox.focus(); await checkbox.press("Space");
    await db.update(s.preferences).set({ theme: "light" }).where(eq(s.preferences.userId, owner));
    await page.goto("/"); await expect(page.getByRole("heading", { level: 1 })).toContainText("Teste"); await page.screenshot({ path: info.outputPath("home-light-mobile.png"), fullPage: true });
  } finally {
    for (const table of [s.taskEvents, s.tasks, s.goals, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(s.user).where(eq(s.user.id, owner)); await client.end();
  }
});
