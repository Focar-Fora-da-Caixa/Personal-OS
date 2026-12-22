import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn, shiftDate } from "../../src/features/daily/domain";

test("shared layouts contain long content, keep controls aligned and cover desktop/mobile routes", async ({ page, context }, info) => {
  test.setTimeout(180000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), area = randomUUID(), task = randomUUID(), habit = randomUUID(), today = todayIn("America/Sao_Paulo");
  try {
    await db.insert(s.user).values({ id: owner, name: "Design test", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Teste", theme: "light" });
    await db.insert(s.areas).values({ id: area, userId: owner, code: "design", name: "Trabalho e projetos pessoais", sortOrder: 0 });
    await db.insert(s.tasks).values([
      { id: task, userId: owner, areaId: area, title: "Revisar o planejamento e organizar as próximas entregas", status: "todo", scheduledDate: today, scheduledTime: "17:25", durationMinutes: 120 },
      { id: randomUUID(), userId: owner, areaId: area, title: "Uma pendência para revisar", status: "todo", scheduledDate: shiftDate(today, -1) },
    ]);
    await db.insert(s.habits).values({ id: habit, userId: owner, areaId: area, name: "Praticar guitarra e revisar o repertório", startedOn: today });
    await db.insert(s.habitSchedules).values({ id: randomUUID(), userId: owner, habitId: habit, frequency: "daily", recordingMode: "check", target: "1", unit: "vez", weekdays: [], effectiveFrom: today, timezone: "America/Sao_Paulo" });
    await db.insert(s.goals).values(["Lançar um projeto pessoal com uma proposta clara", "Estudar um novo repertório", "Organizar a mudança", "Concluir uma entrega importante"].map(title => ({ id: randomUUID(), userId: owner, areaId: area, title, dueDate: shiftDate(today, 30) })));
    await db.insert(s.projects).values({ id: randomUUID(), userId: owner, areaId: area, title: "Meu próximo projeto", status: "in_progress" });
    await db.insert(s.dayFlows).values({ id: randomUUID(), userId: owner, date: today, blocks: [{ id: randomUUID(), title: "Começar com calma e preparar o dia", time: "07:00", scope: "none", scopeId: null, habitIds: [habit], taskIds: [task], state: "todo", action: "none" }] });
    const token = randomUUID();
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const routes = ["/", "/daily", "/weekly", "/tasks", "/habits", "/goals", "/projects", "/areas", "/identity", "/calendar", "/finance", "/journal", "/skills", "/reviews", "/settings", "/settings/guide", "/guide?stage=day", "/guide?stage=week"];
    const measurements = [];
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        const response = await page.goto(route);
        expect(response?.status(), route).toBeLessThan(400);
        await expect(page.locator("main h1").first()).toBeVisible();
        await expect(page.locator(".app-loading-screen")).toBeHidden();
        await page.evaluate(async () => { await document.fonts.ready; await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))); });
        const geometry = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth - innerWidth,
          gutter: Number.parseFloat(getComputedStyle(document.querySelector("main")!).paddingLeft),
          panels: [...document.querySelectorAll("main .panel")].map(node => { const c = getComputedStyle(node); return { padding: c.padding, height: Math.round(node.getBoundingClientRect().height) }; }),
        }));
        measurements.push({ width, route, ...geometry });
        expect.soft(geometry.overflow, `${width}px ${route}: page overflow`).toBeLessThanOrEqual(1);
        expect.soft(geometry.gutter, `${width}px ${route}: shared page gutter`).toBeGreaterThanOrEqual(16);
        if (route === "/") {
          const progressionLink = page.getByRole("link", { name: "Ver minha evolução", exact: true });
          await expect(progressionLink.locator("svg")).toHaveCount(1);
          expect((await progressionLink.boundingBox())!.width).toBeGreaterThanOrEqual(44);
        }
        if (route === "/guide?stage=week") {
          const confirmation = page.getByLabel("Conferi meus objetivos e compromissos da semana", { exact: true });
          const label = page.locator(".guide-step-actions .check-option");
          const advance = page.getByRole("button", { name: "Escolher prioridades", exact: true });
          const checkboxBox = (await confirmation.boundingBox())!;
          const spacing = await label.evaluate(node => {
            const range = document.createRange();
            range.selectNodeContents(node.lastChild!);
            return { textLeft: range.getBoundingClientRect().left, bottom: node.getBoundingClientRect().bottom };
          });
          expect(spacing.textLeft - checkboxBox.x - checkboxBox.width).toBeGreaterThanOrEqual(8);
          expect((await advance.boundingBox())!.y - spacing.bottom).toBeGreaterThanOrEqual(12);
          await expect(advance).toBeDisabled();
          await expect(page.getByRole("link", { name: "Meus horários", exact: true })).toHaveCSS("border-top-style", "solid");
          await expect(page.locator(".guide-goal-links .action-link-item")).toHaveCount(4);
        }
        await page.screenshot({ path: info.outputPath(`${width}-${route === "/" ? "home" : route.replace(/\W+/g, "-").replace(/^-/, "")}.png`), fullPage: true });
      }
    }
    await page.goto("/daily");
    await expect(page.getByLabel("Nova tarefa", { exact: true })).toHaveCSS("font-size", "16px");
    const taskSummary = page.locator(".flow-timeline .task-details > summary").first();
    await expect(taskSummary).toBeVisible();
    expect((await taskSummary.boundingBox())!.height).toBeLessThan(48);
    expect(await page.locator(".day-timeline").evaluate(node => node.getBoundingClientRect().top)).toBeLessThan(await page.locator(".planning-panel").evaluate(node => node.getBoundingClientRect().top));
    await taskSummary.click();
    await expect(page.locator(".flow-timeline .task-editor-fields")).toBeVisible();
    await page.screenshot({ path: info.outputPath("390-task-editor.png"), fullPage: true });

    // A narrow phone, tablet and small desktop expose intermediate breakpoint bugs.
    for (const width of [320, 768, 1024]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/daily", "/tasks", "/settings"]) {
        await page.goto(route);
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px ${route}`).toBeLessThanOrEqual(1);
      }
    }
    await db.update(s.preferences).set({ theme: "dark" }).where(eq(s.preferences.userId, owner));
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ["/", "/daily", "/tasks", "/calendar", "/settings", "/guide?stage=day", "/guide?stage=week"]) {
        await page.goto(route);
        await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "dark");
        await expect(page.locator("main h1").first()).toBeVisible();
        await expect(page.locator(".app-loading-screen")).toBeHidden();
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `dark ${width}px ${route}`).toBeLessThanOrEqual(1);
        await page.screenshot({ path: info.outputPath(`dark-${width}-${route === "/" ? "home" : route.replace(/\W+/g, "-").replace(/^-/, "")}.png`), fullPage: true });
      }
    }
    await info.attach("layout-measurements", { body: JSON.stringify(measurements, null, 2), contentType: "application/json" });
  } finally {
    try {
      for (const table of [s.guideSteps, s.guidePreferences, s.dayFlows, s.taskEvents, s.tasks, s.habitLogs, s.habitSchedules, s.habits, s.projects, s.goals, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    } finally { await client.end(); }
  }
});
