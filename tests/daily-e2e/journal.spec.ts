import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn } from "../../src/features/daily/domain";

test("journal: write, contextual links, private search, concurrent edit, archive and removal", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), second = randomUUID(), token = randomUUID(), today = todayIn("America/Sao_Paulo"), goal = randomUUID(), project = randomUUID(), review = randomUUID();
  let seeded = false;
  try {
    await db.insert(s.user).values([owner, second].map(id => ({ id, name: "Journal UI", email: `${id}@example.com`, emailVerified: true }))); seeded = true;
    await db.insert(s.account).values([owner, second].map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId })));
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const cookie = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: cookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.goto("/journal"); await expect(page.getByRole("heading", { name: "Seu diário começa aqui.", exact: true })).toBeVisible();
    const [area] = await db.select().from(s.areas).where(eq(s.areas.userId, owner));
    await db.insert(s.goals).values({ id: goal, userId: owner, areaId: area.id, title: "Meta do diário", horizonMonths: 6 });
    await db.insert(s.projects).values({ id: project, userId: owner, areaId: area.id, title: "Projeto do diário" });
    await db.insert(s.reviews).values({ id: review, userId: owner, type: "monthly", startsOn: "2026-11-01", endsOn: "2026-11-30", timezone: "America/Sao_Paulo", answers: { wins: "", challenges: "", lessons: "", nextSteps: "" } });
    await page.getByRole("link", { name: "Novo registro", exact: true }).click();
    await page.getByLabel("Título", { exact: true }).fill("Aprendizado do percurso");
    const body = 'Um segredo de teste.\n<script>window.journalLeak = 1</script>';
    await page.getByLabel("Seu registro", { exact: true }).fill(body);
    // Canceling navigation keeps the private draft in memory.
    page.once("dialog", dialog => dialog.dismiss()); await page.getByRole("link", { name: "Voltar ao diário", exact: true }).click(); await expect(page).toHaveURL(/\/journal\/new$/); await expect(page.getByLabel("Seu registro", { exact: true })).toHaveValue(body);
    await page.getByLabel("Tipo do registro", { exact: true }).selectOption("learning");
    await page.getByText("Área e vínculos", { exact: true }).click(); await page.getByLabel("Área do registro", { exact: true }).selectOption(area.id);
    await page.getByRole("checkbox", { name: "Meta do diário", exact: true }).check(); await page.getByRole("checkbox", { name: "Projeto do diário", exact: true }).check(); await page.getByRole("checkbox", { name: /01\/11\/2026 a 30\/11\/2026/ }).check();
    await page.getByRole("button", { name: "Salvar registro", exact: true }).click(); await expect(page).toHaveURL(/\/journal\/[0-9a-f-]{36}$/);
    const entryPath = new URL(page.url()).pathname, entryId = entryPath.split("/").at(-1)!;
    await page.reload(); await expect(page.getByLabel("Seu registro", { exact: true })).toHaveValue(body);
    expect(await page.evaluate(() => Object.keys(localStorage).some(key => (localStorage.getItem(key) ?? "").includes("segredo de teste")))).toBe(false);
    for (const route of [`/goals/${goal}`, `/projects/${project}`, `/reviews/${review}`, `/daily?date=${today}`]) { await page.goto(route); await expect(page.getByRole("region", { name: "Diário relacionado", exact: true })).toContainText("Aprendizado do percurso"); }
    await page.goto("/journal?q=segredo"); await expect(page.getByRole("heading", { name: "Aprendizado do percurso", exact: true })).toBeVisible(); await expect(page.locator(".journal-list")).not.toContainText("segredo");
    await page.goto(entryPath); const stale = await context.newPage(); await stale.goto(entryPath);
    await page.getByLabel("Seu registro", { exact: true }).fill("Texto atualizado do diário."); await page.getByRole("button", { name: "Salvar registro", exact: true }).click(); await expect(page.getByText("Registro salvo.", { exact: true })).toBeVisible();
    await stale.getByLabel("Seu registro", { exact: true }).fill("Texto antigo em outra aba"); await stale.getByRole("button", { name: "Salvar registro", exact: true }).click(); await expect(stale.getByRole("status")).toContainText("mudou em outra aba"); await expect(stale.getByLabel("Seu registro", { exact: true })).toHaveValue("Texto antigo em outra aba"); await stale.close({ runBeforeUnload: false });
    await page.getByRole("button", { name: "Arquivar registro", exact: true }).click(); await expect(page.getByRole("button", { name: "Restaurar registro", exact: true })).toBeVisible(); await expect(page.locator(".journal-body")).toHaveText("Texto atualizado do diário.");
    await page.goto("/journal?state=archived"); await expect(page.getByRole("heading", { name: "Aprendizado do percurso", exact: true })).toBeVisible();
    await page.goto(entryPath); await page.getByRole("button", { name: "Restaurar registro", exact: true }).click(); await expect(page.getByLabel("Seu registro", { exact: true })).toHaveValue("Texto atualizado do diário.");
    await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => window.scrollTo(0, 0)); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); await page.screenshot({ path: info.outputPath("journal-mobile.png"), fullPage: false });
    await page.getByRole("link", { name: "Remover este registro", exact: true }).click(); await page.getByRole("button", { name: "Remover Aprendizado do percurso", exact: true }).click();
    await page.getByRole("checkbox", { name: "Entendo e quero remover este registro.", exact: true }).check(); await page.getByRole("button", { name: "Remover definitivamente", exact: true }).click(); await expect(page.getByText("Nenhum registro nesta página.", { exact: true })).toBeVisible();
    const otherToken = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: second, token: otherToken, expiresAt: new Date(Date.now() + 3600000) });
    const otherCookie = await serializeSignedCookie("better-auth.session_token", otherToken, TEST_SECRET, { path: "/" }); await context.clearCookies(); await context.addCookies([{ name: "better-auth.session_token", value: otherCookie.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await db.insert(s.journalEntries).values({ id: entryId, userId: owner, date: today, title: "Privado da primeira conta", body: "Nunca mostrar à segunda conta" });
    await page.goto(entryPath); await expect(page.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible();
    await page.goto("/journal?q=Nunca"); await expect(page.locator(".journal-list")).not.toContainText("Privado da primeira conta");
  } finally {
    try { for (const userId of seeded ? [owner, second] : []) { for (const table of [s.journalEntries, s.reviewEvents, s.reviews, s.projects, s.goals, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
