import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn } from "../../src/features/daily/domain";

test("task filters: query persistence, list/board edits, dates, areas and account isolation", async ({ page, context, browser }, info) => {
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

    const area = randomUUID(), secondArea = randomUUID(), secretArea = randomUUID(), project = randomUUID();
    const today = todayIn("America/Sao_Paulo"), past = "2026-01-01", taskId = randomUUID();
    await db.insert(s.areas).values([
      { id:area,userId:owners[0],code:"business",name:"Modo de teste",sortOrder:0 },
      { id:secondArea,userId:owners[0],code:"editorial",name:"Focar de teste",sortOrder:1 },
      { id:secretArea,userId:owners[1],code:"private",name:"Área secreta",sortOrder:0 },
    ]);
    await db.insert(s.projects).values({ id:project,userId:owners[0],areaId:area,title:"Site de teste" });
    await db.insert(s.tasks).values([
      { id:taskId,userId:owners[0],areaId:area,projectId:project,title:"Revisar proposta Modo",scheduledDate:today,status:"todo" },
      { id:randomUUID(),userId:owners[0],areaId:secondArea,title:"Publicar vídeo Focar",scheduledDate:past,status:"todo" },
      { id:randomUUID(),userId:owners[0],title:"Rascunho sem vínculos" },
      { id:randomUUID(),userId:owners[0],areaId:secondArea,title:"Entrega concluída",scheduledDate:past,status:"done",completedAt:new Date() },
      { id:randomUUID(),userId:owners[0],title:"Proposta cancelada",scheduledDate:today,status:"canceled" },
      { id:randomUUID(),userId:owners[1],areaId:secretArea,title:"Sigilo da outra conta" },
    ]);
    await page.goto(`/tasks?filter=all&area=${area}`);
    const form = page.getByRole("form", { name:"Buscar e filtrar tarefas",exact:true });
    await form.getByRole("searchbox",{name:"Buscar tarefas",exact:true}).fill("proposta");
    await form.getByRole("combobox",{name:"Planejada para",exact:true}).selectOption("today");
    await form.getByRole("button",{name:"Aplicar filtros",exact:true}).click();
    await expect(page.getByText("1 tarefa encontrada",{exact:true})).toBeVisible();
    await expect(page.getByText("Revisar proposta Modo",{exact:true})).toBeVisible();
    await page.getByRole("link",{name:"Quadro",exact:true}).click();
    await expect(page).toHaveURL(new RegExp(`area=${area}`));
    const board = page.getByRole("region",{name:"Quadro de tarefas",exact:true});
    await expect(board.getByRole("heading",{name:"Revisar proposta Modo",exact:true})).toBeVisible();
    await board.getByLabel("Status de Revisar proposta Modo",{exact:true}).selectOption("done");
    await board.getByRole("button",{name:"Mover Revisar proposta Modo",exact:true}).click();
    await expect(board.getByRole("region",{name:"Concluídas",exact:true}).getByRole("heading",{name:"Revisar proposta Modo",exact:true})).toBeVisible();
    expect((await db.select().from(s.tasks).where(eq(s.tasks.id,taskId)))[0].status).toBe("done");
    await page.getByRole("link",{name:"Concluídas",exact:true}).click();
    await page.getByRole("link",{name:"Lista",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Lista de tarefas",exact:true})).toBeVisible();
    await expect(page.getByText("Revisar proposta Modo",{exact:true})).toBeVisible();
    await page.reload();
    await expect(form.getByRole("combobox",{name:"Área",exact:true})).toHaveValue(area);
    await expect(form.getByRole("combobox",{name:"Planejada para",exact:true})).toHaveValue("today");
    await page.setViewportSize({width:390,height:1100});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:info.outputPath("task-filters-mobile.png"),animations:"disabled"});
    await page.setViewportSize({width:1440,height:1100});
    await page.screenshot({path:info.outputPath("task-filters-desktop.png"),animations:"disabled"});
    await page.goto("/tasks?filter=all&period=overdue");
    await expect(page.getByText("Publicar vídeo Focar",{exact:true})).toBeVisible();
    await expect(page.getByText("Entrega concluída",{exact:true})).toHaveCount(0);
    await page.goto("/tasks?filter=all&period=undated");
    await expect(page.getByText("Rascunho sem vínculos",{exact:true})).toBeVisible();
    await page.goto("/tasks?status=canceled");
    await expect(page.getByText("Proposta cancelada",{exact:true})).toBeVisible();
    await expect(page.getByText("1 tarefa encontrada",{exact:true})).toBeVisible();
    await page.goto("/tasks?period=range&from=2026-12-09&to=2026-12-08");
    await expect(page.locator(".form-error[role=alert]")).toContainText("Confira o intervalo");
    await expect(page.locator(".task-row")).toHaveCount(0);
    await page.goto(`/tasks?area=${secretArea}`);
    await expect(page.locator(".form-error[role=alert]")).toContainText("Área ou projeto indisponível");
    await expect(page.getByText("Sigilo da outra conta",{exact:true})).toHaveCount(0);
    const other = await second.newPage(); await other.goto("/tasks?filter=all");
    await expect(other.getByText("Sigilo da outra conta",{exact:true})).toBeVisible();
    await expect(other.getByText("Revisar proposta Modo",{exact:true})).toHaveCount(0);
  } finally {
    await second.close();
    for (const userId of owners) {
      for (const table of [s.taskEvents, s.tasks, s.projectGoals, s.projects, s.reviewEvents, s.reviews, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    }
    await client.end();
  }
});
