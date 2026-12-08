import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";

test("project views: cards/list/board, versioned moves, filters, no deadlines and private mobile use", async ({ page, context, browser }, info) => {
  test.setTimeout(60000);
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

    const area=randomUUID(),secretArea=randomUUID(),id=randomUUID(),continuous=randomUUID(),goal=randomUUID(),pending=randomUUID();
    await db.insert(s.areas).values([{id:area,userId:owners[0],code:"business",name:"Área A",sortOrder:0},{id:secretArea,userId:owners[1],code:"private",name:"Área secreta",sortOrder:0}]);
    await db.insert(s.goals).values({id:goal,userId:owners[0],areaId:area,title:"Resultado preservado"});
    await db.insert(s.projects).values([
      {id,userId:owners[0],areaId:area,title:"Site paralelo",description:"Entrega para validar renda extra",status:"planned",startDate:"2026-12-01",dueDate:"2026-12-31"},
      {id:continuous,userId:owners[0],areaId:area,title:"Projeto sem prazo",status:"not_started"},
      {id:randomUUID(),userId:owners[0],areaId:area,title:"Concluído sem tarefas",status:"completed"},
      {id:randomUUID(),userId:owners[0],areaId:area,title:"Projeto arquivado",archivedAt:new Date()},
      {id:randomUUID(),userId:owners[1],areaId:secretArea,title:"Projeto sigiloso"},
    ]);
    await db.insert(s.projectGoals).values({userId:owners[0],projectId:id,goalId:goal});
    await db.insert(s.tasks).values([
      {id:pending,userId:owners[0],projectId:id,title:"Pendente preservada",status:"todo",scheduledDate:"2026-12-10"},
      {id:randomUUID(),userId:owners[0],projectId:id,title:"Feita",status:"done",completedAt:new Date()},
      {id:randomUUID(),userId:owners[0],projectId:id,title:"Cancelada",status:"canceled"},
    ]);
    await page.goto("/projects");await expect(page.getByText("3 projetos encontrados",{exact:true})).toBeVisible();
    const noDeadline=page.locator(".entity-card").filter({has:page.getByRole("heading",{name:"Projeto sem prazo",exact:true})});
    await expect(noDeadline.getByText("Sem prazo definido",{exact:true})).toBeVisible();
    const empty=page.locator(".entity-card").filter({has:page.getByRole("heading",{name:"Concluído sem tarefas",exact:true})});await expect(empty.locator("progress")).toHaveAttribute("value","0");
    await expect(page.getByRole("link",{name:"Projeto arquivado",exact:true})).toHaveCount(0);
    const form=page.getByRole("form",{name:"Filtrar projetos",exact:true});
    await form.getByRole("searchbox",{name:"Buscar projetos",exact:true}).fill("site");
    await form.getByRole("combobox",{name:"Área",exact:true}).selectOption(area);await form.getByRole("button",{name:"Filtrar",exact:true}).click();
    await expect(page.getByText("1 projeto encontrado",{exact:true})).toBeVisible();
    const views=page.getByRole("navigation",{name:"Visualização dos projetos",exact:true});
    await views.getByRole("link",{name:"Lista",exact:true}).click();await expect(page.locator(".project-list>li")).toHaveCount(1);
    await views.getByRole("link",{name:"Quadro",exact:true}).click();const board=page.getByRole("region",{name:"Quadro de projetos",exact:true});
    await expect(board.getByRole("heading",{name:"Site paralelo",exact:true})).toBeVisible();await expect(page).toHaveURL(new RegExp(`area=${area}`));
    const stale=await context.newPage();await stale.goto(page.url());await expect(stale.getByRole("combobox",{name:"Status de Site paralelo",exact:true})).toHaveValue("planned");
    await board.getByRole("combobox",{name:"Status de Site paralelo",exact:true}).selectOption("in_progress");await board.getByRole("button",{name:"Mover Site paralelo",exact:true}).click();
    await expect(board.getByRole("region",{name:"Em andamento",exact:true}).getByRole("heading",{name:"Site paralelo",exact:true})).toBeVisible();
    await stale.getByRole("combobox",{name:"Status de Site paralelo",exact:true}).selectOption("paused");await stale.getByRole("button",{name:"Mover Site paralelo",exact:true}).click();
    await expect(stale.getByText("Este registro mudou em outra aba. Recarregue para continuar.",{exact:true})).toBeVisible();await expect(stale.getByRole("combobox",{name:"Status de Site paralelo",exact:true})).toHaveValue("paused");await stale.close();
    await board.getByRole("combobox",{name:"Status de Site paralelo",exact:true}).selectOption("completed");await board.getByRole("button",{name:"Mover Site paralelo",exact:true}).click();
    await expect(board.getByRole("region",{name:"Concluído",exact:true}).getByRole("heading",{name:"Site paralelo",exact:true})).toBeVisible();
    const task=(await db.select().from(s.tasks).where(eq(s.tasks.id,pending)))[0];expect(task.status).toBe("todo");expect(task.scheduledDate).toBe("2026-12-10");
    const project=(await db.select().from(s.projects).where(eq(s.projects.id,id)))[0];expect(project.dueDate).toBe("2026-12-31");expect(project.version).toBe(3);
    expect((await db.select().from(s.projectGoals).where(eq(s.projectGoals.projectId,id))).length).toBe(1);
    await page.setViewportSize({width:1440,height:1100});await board.getByRole("heading",{name:"Site paralelo",exact:true}).scrollIntoViewIfNeeded();
    await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath("project-board-desktop.png"),animations:"disabled"});
    await page.setViewportSize({width:390,height:1100});await page.goto(`/projects?view=list&area=${area}`);await expect(page.locator(".project-list>li")).toHaveCount(3);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:info.outputPath("project-list-mobile.png"),animations:"disabled"});
    await views.getByRole("link",{name:"Quadro",exact:true}).click();await expect(board).toBeVisible();
    await expect.poll(()=>board.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeGreaterThan(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
    await page.screenshot({path:info.outputPath("project-board-mobile.png"),animations:"disabled"});
    await page.getByRole("link",{name:"Novo projeto",exact:true}).click();await expect(page.getByRole("textbox",{name:"Título do projeto",exact:true})).toBeVisible();
    const create=page.locator("#new-project");await expect(create.getByRole("combobox",{name:"Área da vida",exact:true})).toHaveValue(area);
    await create.getByRole("textbox",{name:"Título do projeto",exact:true}).fill("Entrega sem data");await create.getByRole("button",{name:"Criar projeto",exact:true}).click();
    await expect(page.getByRole("link",{name:"Entrega sem data",exact:true})).toBeVisible();
    const created=(await db.select().from(s.projects).where(eq(s.projects.userId,owners[0]))).find(row=>row.title==="Entrega sem data")!;expect(created.dueDate).toBeNull();expect(created.startDate).toBeNull();
    const other=await second.newPage();await other.goto("/projects?view=board");await expect(other.getByRole("heading",{name:"Projeto sigiloso",exact:true})).toBeVisible();await expect(other.getByRole("heading",{name:"Site paralelo",exact:true})).toHaveCount(0);
    await other.goto(`/projects?view=list&area=${area}`);await expect(other.locator(".form-error[role=alert]")).toContainText("Área indisponível");await expect(other.locator(".project-list>li")).toHaveCount(0);
  } finally {
    await second.close();
    for (const userId of owners) {
      for (const table of [s.taskEvents, s.tasks, s.projectGoals, s.projects, s.goals, s.reviewEvents, s.reviews, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    }
    await client.end();
  }
});
