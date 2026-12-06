import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { credentialContext, seal } from "../../src/features/calendar/crypto";
import { FILE_SCOPE } from "../../src/features/sheets/domain";
test("Sheets UI: separate connection, on-demand Picker and local disconnect", async ({ page, context }, info) => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost","127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), token = randomUUID(), connectionId = randomUUID(); let loads = 0;
  try {
    await db.insert(s.user).values({ id: owner, name: "Teste Sheets", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: "sheets-test-owner" });
    await db.insert(s.session).values({ id: randomUUID(), userId: owner, token, expiresAt: new Date(Date.now()+3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.route("https://apis.google.com/js/api.js", async route => {
      loads++;
      await route.fulfill({ contentType:"application/javascript", body: `window.gapi={load:(_name,callback)=>callback()};window.google={picker:{DocsViewMode:{LIST:"list"},DocsView:class{setMimeTypes(){return this}setMode(){return this}},PickerBuilder:class{addView(){return this}setOAuthToken(value){window.testPickerToken=value;return this}setDeveloperKey(){return this}setAppId(){return this}setOrigin(){return this}setLocale(){return this}setCallback(callback){this.callback=callback;return this}build(){return{setVisible:()=>setTimeout(()=>this.callback({action:'cancel'}),20),dispose:()=>{}}}}}};` });
    });
    await page.goto("/finance/sheets"); await expect(page.getByRole("heading",{name:"Google Sheets.",exact:true})).toBeVisible(); await expect(page.getByRole("button",{name:"Conectar Google Sheets",exact:true})).toBeEnabled(); expect(loads).toBe(0);
    await db.insert(s.googleSheetsConnections).values({ id: connectionId, userId: owner, subject: "sheets-test-owner", state:"active", generation:1, version:1, scopes:[FILE_SCOPE], accessToken:seal(TEST_SECRET,credentialContext(owner,connectionId,1,"sheets:access"),"short-lived-test-picker-token"),refreshToken:seal(TEST_SECRET,credentialContext(owner,connectionId,1,"sheets:refresh"),"never-sent-refresh-token"),expiresAt:new Date(Date.now()+3600000) });
    await page.reload(); await page.getByRole("button",{name:"Escolher planilha no Google",exact:true}).click();
    await expect(page.getByRole("button",{name:"Escolher planilha no Google",exact:true})).toBeEnabled(); expect(loads).toBe(1);
    expect(await page.evaluate(()=> (window as Window & {testPickerToken?:string}).testPickerToken)).toBe("short-lived-test-picker-token");
    expect((await db.select().from(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId,owner))).length).toBe(0);
    for(const width of [1280,390]){await page.setViewportSize({width,height:1000});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.evaluate(async()=>{window.scrollTo(0,0);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});await page.screenshot({path:info.outputPath(`sheets-${width}.png`),fullPage:false});}
    await page.getByRole("button",{name:"Desconectar Google Sheets",exact:true}).click(); await expect(page.getByRole("button",{name:"Conectar Google Sheets",exact:true})).toBeVisible();
    const [row] = await db.select().from(s.googleSheetsConnections).where(eq(s.googleSheetsConnections.userId,owner)); expect(row.accessToken).toBeNull();expect(row.refreshToken).toBeNull();
    await page.goto("/api/integrations/google/sheets/callback?state=forged&code=private-code");await expect(page).toHaveURL(/finance\/sheets\?notice=failed/);await expect(page.getByText("Não foi possível concluir a conexão. Tente novamente com a mesma conta do login.",{exact:true})).toBeVisible();
  }finally{for(const table of [s.financeCategories,s.personalValues,s.areas])await db.delete(table).where(eq(table.userId,owner));await db.delete(s.user).where(eq(s.user.id,owner));await client.end();}
});
