import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("global search: keyboard access, grouped results, private POST, archives, pagination and mobile", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], token = randomUUID(), area = randomUUID(), skill = randomUUID(), task = randomUUID(), journal = randomUUID(), material = randomUUID();
  let seeded = false;
  const query = "BuscaUI", privateBody = "BuscaUI body-only-private-sentinel";
  const urls: string[] = [];
  page.on("request", request => { if (new URL(request.url()).origin === "http://127.0.0.1:3100") urls.push(request.url()); });
  try {
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Search UI", email: id + "@example.com", emailVerified: true }))); seeded = true;
    await db.insert(s.preferences).values(owners.map(userId => ({ userId, nickname: "Teste" })));
    await db.insert(s.account).values(owners.map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId })));
    await db.insert(s.session).values({ id: randomUUID(), userId: owners[0], token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/"); // Initializes the existing account defaults.
    await db.insert(s.identityTraits).values({ id: randomUUID(), userId: owners[0], name: query + " Identidade", practice: "Prática privada" });
    await db.insert(s.areas).values({ id: area, userId: owners[0], name: query + " Área", code: "search", sortOrder: 100 });
    await db.insert(s.tasks).values({ id: task, userId: owners[0], title: query + " Tarefa", description: "Conteúdo arquivado preservado" });
    await db.insert(s.projects).values({ id: randomUUID(), userId: owners[0], areaId: area, title: query + " Projeto" });
    await db.insert(s.goals).values({ id: randomUUID(), userId: owners[0], areaId: area, title: query + " Meta" });
    await db.insert(s.habits).values({ id: randomUUID(), userId: owners[0], areaId: area, name: query + " Hábito", startedOn: "2026-12-01" });
    await db.insert(s.skills).values({ id: skill, userId: owners[0], areaId: area, name: query + " Habilidade", objective: "", studyPlan: "", currentLevel: "", desiredLevel: "" });
    await db.insert(s.skillResources).values({ id: material, userId: owners[0], skillId: skill, label: query + " Material", url: "https://example.com/material" });
    await db.insert(s.journalEntries).values({ id: journal, userId: owners[0], title: "Nota reservada", date: "2026-12-06", body: privateBody });
    await db.insert(s.reviews).values({ id: randomUUID(), userId: owners[0], type: "weekly", startsOn: "2026-11-30", endsOn: "2026-12-06", timezone: "America/Sao_Paulo", answers: { wins: "", challenges: "", lessons: query + " reflection-only-private-sentinel", nextSteps: "" } });
    await db.insert(s.driveShortcuts).values({ id: randomUUID(), userId: owners[0], fileId: "search_ui_file", label: query + " Arquivo", originalName: "Arquivo original", mimeType: "application/pdf", verifiedAt: new Date() });
    await db.insert(s.tasks).values({ id: randomUUID(), userId: owners[1], title: "Only-other-user-private" });
    await expect(page.getByRole("button", { name: "Adicionar tarefa", exact: true })).toBeEnabled();
    await page.keyboard.press("Meta+k"); await expect(page).toHaveURL(/\/search$/);
    const input = page.getByLabel("O que você procura?", { exact: true });
    await expect(input).toBeFocused(); await input.fill(query);
    const request = page.waitForRequest(request => request.method() === "POST" && new URL(request.url()).pathname === "/search");
    await page.getByRole("button", { name: "Buscar", exact: true }).click(); await request;
    const results = page.getByRole("region", { name: "Resultados da busca", exact: true });
    await expect(results.getByRole("heading", { level: 2 })).toHaveCount(11);
    await expect(results).toContainText("Nota reservada"); await expect(results).not.toContainText("body-only-private-sentinel"); await expect(results).not.toContainText("reflection-only-private-sentinel");
    expect(urls.every(value => !value.includes(query))).toBe(true); await expect(page).toHaveURL(/\/search$/);
    expect(await page.evaluate(() => Object.values(localStorage).some(value => String(value).includes("BuscaUI")))).toBe(false);
    expect(await page.evaluate(() => Object.values(sessionStorage).some(value => String(value).includes("BuscaUI")))).toBe(false);
    await results.getByRole("link", { name: /BuscaUI Área/ }).click(); await expect(page).toHaveURL(new RegExp("/areas#area-" + area + "$"));
    await expect(page.locator("#area-" + area)).toBeInViewport();
    await page.keyboard.press("Control+k"); await expect(page).toHaveURL(/\/search$/); await input.fill(query); await page.getByRole("button", { name: "Buscar", exact: true }).click(); await expect(results).toBeVisible();
    await results.getByRole("link", { name: /BuscaUI Material/ }).click(); await expect(page).toHaveURL(new RegExp("/skills/" + skill + "#material-" + material + "$")); await expect(page.locator("#material-" + material)).toBeInViewport();
    await db.update(s.tasks).set({ archivedAt: new Date() }).where(eq(s.tasks.id, task));
    await page.goto("/search"); await input.fill(query); await page.getByLabel("Tipo de resultado", { exact: true }).selectOption("task"); await page.getByLabel("Estado dos registros", { exact: true }).selectOption("archived"); await page.getByRole("button", { name: "Buscar", exact: true }).click();
    await expect(results).toContainText("Arquivado"); await results.getByRole("link", { name: /BuscaUI Tarefa/ }).click();
    await expect(page.getByText("Tarefa arquivada", { exact: true })).toBeVisible(); await expect(page.getByText("Conteúdo arquivado preservado", { exact: true })).toBeVisible();
    await page.goto("/journal/new"); await page.getByLabel("Seu registro", { exact: true }).fill("Rascunho que não pode ser perdido");
    page.once("dialog", dialog => dialog.dismiss()); await page.keyboard.press("Meta+k"); await expect(page).toHaveURL(/\/journal\/new$/); await expect(page.getByLabel("Seu registro", { exact: true })).toHaveValue("Rascunho que não pode ser perdido");
    page.once("dialog", dialog => dialog.accept()); await page.keyboard.press("Meta+k"); await expect(page).toHaveURL(/\/search$/);
    await db.insert(s.tasks).values(Array.from({ length: 26 }, (_, index) => ({ id: randomUUID(), userId: owners[0], title: "PaginarBusca " + String(index).padStart(2, "0") })));
    await input.fill("PaginarBusca"); await page.getByRole("button", { name: "Buscar", exact: true }).click(); await expect(results.getByRole("link")).toHaveCount(5);
    await page.getByRole("button", { name: "Ver mais tarefas", exact: true }).click(); await expect(results.getByRole("link")).toHaveCount(20);
    await page.getByRole("button", { name: "Próxima", exact: true }).click(); await expect(results.getByRole("link")).toHaveCount(6); await expect(results).toContainText("Página 2");
    await page.getByRole("button", { name: "Anterior", exact: true }).click(); await expect(results.getByRole("link")).toHaveCount(20);
    await page.getByRole("button", { name: "Limpar", exact: true }).click(); await expect(results).toHaveCount(0); await expect(input).toHaveValue("");
    await input.fill("Only-other-user-private"); await page.getByRole("button", { name: "Buscar", exact: true }).click(); await expect(page.getByRole("heading", { name: "Nenhum registro encontrado.", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Limpar", exact: true }).click(); await input.fill(query); await page.getByRole("button", { name: "Buscar", exact: true }).click(); await expect(results).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => scrollTo(0, 0)); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath("global-search-mobile.png"), fullPage: true });
    await page.getByRole("link", { name: "Abrir pesquisa global", exact: true }).click(); await expect(input).toBeVisible();
    const otherToken = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: owners[1], token: otherToken, expiresAt: new Date(Date.now() + 3600000) });
    const otherSigned = await serializeSignedCookie("better-auth.session_token", otherToken, TEST_SECRET, { path: "/" }); await context.clearCookies(); await context.addCookies([{ name: "better-auth.session_token", value: otherSigned.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/search"); await expect(input).toHaveValue(""); await expect(page.locator("main")).not.toContainText("Nota reservada"); await input.fill(query); await page.getByRole("button", { name: "Buscar", exact: true }).click(); await expect(page.getByRole("heading", { name: "Nenhum registro encontrado.", exact: true })).toBeVisible();
  } finally {
    try { for (const userId of seeded ? owners : []) {
      for (const table of [s.identityTraits, s.driveShortcuts, s.skills, s.reviewEvents, s.reviews, s.journalEntries, s.tasks, s.habits, s.goals, s.projects, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    } } finally { await client.end(); }
  }
});
