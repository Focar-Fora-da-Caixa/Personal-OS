import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { todayIn } from "../../src/features/daily/domain";

// Headless Chromium normally hides native scrollbars. Keep them visible here.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });
test("stable page gutters, themed scrollbars, modal locks and hover/focus without geometry changes", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri:url.toString(),timezone:"Z" }), db = drizzle({ client,schema:s,mode:"default" });
  const owner=randomUUID(), area=randomUUID(), habit=randomUUID(), today=todayIn("America/Sao_Paulo");
  try {
    await db.insert(s.user).values({id:owner,name:"Scroll test",email:`${owner}@example.com`,emailVerified:true});
    await db.insert(s.account).values({id:randomUUID(),userId:owner,providerId:"google",accountId:owner});
    await db.insert(s.preferences).values({userId:owner,nickname:"Teste",theme:"light"});
    await db.insert(s.areas).values({id:area,userId:owner,code:"scroll",name:"Área de teste",sortOrder:0});
    await db.insert(s.tasks).values(Array.from({length:30},(_,i)=>({id:randomUUID(),userId:owner,areaId:area,title:`UI ${String(i).padStart(2,"0")}`,status:"todo" as const,scheduledDate:today})));
    await db.insert(s.habits).values({id:habit,userId:owner,areaId:area,name:"Check de teste",startedOn:today});
    await db.insert(s.habitSchedules).values({id:randomUUID(),userId:owner,habitId:habit,frequency:"daily",recordingMode:"check",target:"1",unit:"vez",weekdays:[],effectiveFrom:today,timezone:"America/Sao_Paulo"});
    const token=randomUUID();await db.insert(s.session).values({id:randomUUID(),userId:owner,token,expiresAt:new Date(Date.now()+3600000)});
    const signed=await serializeSignedCookie("better-auth.session_token",token,TEST_SECRET,{path:"/"});
    await context.addCookies([{name:"better-auth.session_token",value:signed.split(";")[0].split("=").slice(1).join("="),url:"http://127.0.0.1:3100",httpOnly:true,sameSite:"Lax"}]);
    await page.emulateMedia({reducedMotion:"reduce"}); await page.setViewportSize({width:1440,height:1000});
    await page.goto("/inbox");await expect(page.getByRole("heading",{name:"Inbox",level:1,exact:true})).toBeVisible();
    // Exercise classic scrollbars even on systems normally using overlay scrollbars.
    const classic=await page.addStyleTag({content:':root{scrollbar-width:auto!important;scrollbar-color:auto!important}:root::-webkit-scrollbar{width:14px!important;height:14px!important}'});
    const geometry=async()=>{await expect(page.locator(".page-content")).toBeVisible();return page.evaluate(async()=>{await document.fonts.ready;await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));const main=document.querySelector(".page-content")!.getBoundingClientRect();return {x:main.x,width:main.width,client:document.documentElement.clientWidth,viewport:innerWidth,height:document.documentElement.scrollHeight,viewportHeight:innerHeight};});};
    const short=await geometry();expect(short.height).toBeLessThanOrEqual(short.viewportHeight+1);
    // Change content on the same document so the diagnostic classic scrollbar stays enabled.
    const filler=await page.evaluate(()=>{const node=document.createElement("div");node.id="scroll-test-filler";node.style.height="200vh";document.querySelector("main")!.append(node);return node.id;});
    const long=await geometry();expect(long.height).toBeGreaterThan(long.viewportHeight);expect(Math.abs(long.x-short.x)).toBeLessThan(1);expect(Math.abs(long.width-short.width)).toBeLessThan(1);expect(long.viewport-long.client).toBeGreaterThan(0);
    await page.evaluate(id=>document.getElementById(id)?.remove(),filler);
    await page.goto("/tasks");await expect(page.getByText("30 tarefas encontradas",{exact:true})).toBeVisible();
    await page.addStyleTag({content:':root{scrollbar-width:auto!important;scrollbar-color:auto!important}:root::-webkit-scrollbar{width:14px!important;height:14px!important}'});
    const beforeModal=await geometry();expect(beforeModal.height).toBeGreaterThan(beforeModal.viewportHeight);
    await db.update(s.preferences).set({nickname:null}).where(eq(s.preferences.userId,owner));
    await page.reload();await expect(page.getByRole("dialog",{name:"Como podemos te chamar?",exact:true})).toBeVisible();
    // Reapply classic diagnostic styling after reload; actual modal remains open.
    await page.addStyleTag({content:':root{scrollbar-width:auto!important;scrollbar-color:auto!important}:root::-webkit-scrollbar{width:14px!important;height:14px!important}'});
    const locked=await geometry();expect(Math.abs(locked.width-beforeModal.width)).toBeLessThan(1);
    await page.getByRole("button",{name:"Agora não",exact:true}).click();expect(Math.abs((await geometry()).width-locked.width)).toBeLessThan(1);
    // Remove only test styling by navigating to real pages using production styles.
    await page.goto("/inbox");await expect(page.getByRole("heading",{name:"Inbox",level:1,exact:true})).toBeVisible();const inbox=await geometry();
    await page.goto("/tasks");await expect(page.getByText("30 tarefas encontradas",{exact:true})).toBeVisible();
    const tasks=await geometry();expect(tasks.height).toBeGreaterThan(tasks.viewportHeight);expect(Math.abs(tasks.width-inbox.width)).toBeLessThan(1);
    const quiet=page.getByRole("link",{name:"Planejar o dia",exact:true});
    await page.mouse.move(0,0);const idle=await quiet.evaluate(el=>getComputedStyle(el).backgroundColor),box=await quiet.boundingBox();
    await quiet.hover();expect(await quiet.evaluate(el=>getComputedStyle(el).backgroundColor)).not.toBe(idle);expect((await quiet.boundingBox())!.width).toBe(box!.width);
    await quiet.focus();await page.keyboard.press("Tab");await page.keyboard.press("Shift+Tab");
    expect(await quiet.evaluate(el=>el.matches(":focus-visible") && getComputedStyle(el).outlineStyle!=="none")).toBeTruthy();
    await page.goto("/areas");const primary=page.getByRole("link",{name:"Nova área",exact:true});await page.mouse.move(0,0);
    const initialFilter=await primary.evaluate(el=>getComputedStyle(el).filter);await primary.hover();expect(await primary.evaluate(el=>getComputedStyle(el).filter)).not.toBe(initialFilter);
    await page.goto("/tasks?view=board");const disabled=page.getByRole("button",{name:"Mover UI 00",exact:true});await expect(disabled).toBeDisabled();
    const disabledColor=await disabled.evaluate(el=>getComputedStyle(el).backgroundColor);await disabled.hover();expect(await disabled.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(disabledColor);
    const scrollStyle=await page.locator(".sidebar nav").evaluate(el=>({width:getComputedStyle(el).scrollbarWidth,color:getComputedStyle(el).scrollbarColor}));
    expect(scrollStyle.width).toBe("thin");expect(await page.locator(".task-board").evaluate(el=>getComputedStyle(el).scrollbarColor)).toBe(scrollStyle.color);
    await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:info.outputPath("scroll-ui-light-desktop.png"),animations:"disabled"});
    await db.update(s.preferences).set({theme:"dark",nickname:"Teste"}).where(eq(s.preferences.userId,owner));
    await page.reload();await expect(page.locator(".app-shell")).toHaveAttribute("data-theme","dark");
    await expect(page.getByText("30 tarefas encontradas",{exact:true})).toBeVisible();await geometry();
    expect(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
    expect(await page.evaluate(()=>getComputedStyle(document.documentElement).scrollbarColor)).toBe(await page.locator(".sidebar nav").evaluate(el=>getComputedStyle(el).scrollbarColor));
    await page.screenshot({path:info.outputPath("scroll-ui-dark-desktop.png"),animations:"disabled"});
    await page.emulateMedia({forcedColors:"active",reducedMotion:"reduce"});expect(await page.locator(".task-board").evaluate(el=>getComputedStyle(el).scrollbarWidth)).toBe("auto");
    await page.emulateMedia({forcedColors:"none",reducedMotion:"reduce"});
    for(const width of [390,768]) {
      await page.setViewportSize({width,height:844});await page.goto("/inbox");await expect(page.getByRole("heading",{name:"Inbox",level:1,exact:true})).toBeVisible();const mobile=await geometry();
      await page.getByRole("button",{name:"Abrir menu",exact:true}).click();await expect(page.getByRole("dialog",{name:"Menu",exact:true})).toBeVisible();
      const opened=await geometry();
      expect(Math.abs(opened.width-mobile.width)).toBeLessThan(1);expect(await page.evaluate(()=>document.body.style.overflow)).toBe("hidden");
      await page.getByRole("button",{name:"Fechar menu",exact:true}).click();expect(Math.abs((await geometry()).width-mobile.width)).toBeLessThan(1);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBeTruthy();
    }
    await page.setViewportSize({width:390,height:844});await page.goto("/tasks?view=board");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBeTruthy();
    const board=page.locator(".task-board");await expect(board).toBeVisible();await geometry();
    await expect.poll(()=>board.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeGreaterThan(0);
    await board.evaluate(el=>{el.scrollLeft=el.scrollWidth;});await expect.poll(()=>board.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
    await page.screenshot({path:info.outputPath("scroll-ui-dark-mobile.png"),animations:"disabled"});
    await classic.dispose();
  } finally {
    for(const table of [s.habitLogs,s.habitSchedules,s.habits,s.taskEvents,s.tasks,s.financeCategories,s.personalValues,s.areas])await db.delete(table).where(eq(table.userId,owner));
    await db.delete(s.user).where(eq(s.user.id,owner));await client.end();
  }
});
