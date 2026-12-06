import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { credentialContext, seal } from "../../src/features/calendar/crypto";
import { FILE_SCOPE } from "../../src/features/sheets/domain";

test("Drive: Picker selection, local organization, links, Home, recent opens and safe removal", async ({ page, context }, info) => {
  test.setTimeout(90000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], token = randomUUID(), connectionId = randomUUID(), project = randomUUID(), skill = randomUUID();
  let seeded = false, pickerLoads = 0;
  try {
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Drive UI", email: id + "@example.com", emailVerified: true }))); seeded = true;
    await db.insert(s.account).values(owners.map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId })));
    await db.insert(s.session).values({ id: randomUUID(), userId: owners[0], token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" });
    await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
    await page.route("https://apis.google.com/js/api.js", async route => {
      pickerLoads++;
      await route.fulfill({ contentType: "application/javascript", body: 'window.gapi={load:(_name,callback)=>callback()};window.google={picker:{DocsViewMode:{LIST:"list"},DocsView:class{setMode(mode){if(mode!=="list")throw Error("Expected list");return this}setIncludeFolders(v){if(!v)throw Error("Expected folders");return this}setSelectFolderEnabled(v){if(!v)throw Error("Expected folder selection");return this}setMimeTypes(){return this}},PickerBuilder:class{addView(){return this}setOAuthToken(value){if(value!=="drive-e2e-short-lived")throw Error("Wrong access token");return this}setDeveloperKey(){return this}setAppId(){return this}setOrigin(){return this}setLocale(){return this}setCallback(callback){this.callback=callback;return this}build(){return{setVisible:()=>setTimeout(()=>this.callback({action:"picked",docs:[{id:window.nextDriveItem||"drive_e2e_file",name:"Untrusted picker title"}]}),20),dispose:()=>{}}}}}};' });
    });
    await page.goto("/drive"); await expect(page.getByRole("button", { name: "Conectar arquivos Google", exact: true })).toBeEnabled(); expect(pickerLoads).toBe(0);
    const [area] = await db.select().from(s.areas).where(eq(s.areas.userId, owners[0]));
    await db.insert(s.projects).values({ id: project, userId: owners[0], areaId: area.id, title: "Projeto do arquivo" });
    await db.insert(s.skills).values({ id: skill, userId: owners[0], areaId: area.id, name: "Habilidade do arquivo", objective: "", currentLevel: "", desiredLevel: "", studyPlan: "" });
    await db.insert(s.googleSheetsConnections).values({ id: connectionId, userId: owners[0], state: "active", generation: 1, version: 1, scopes: [FILE_SCOPE], accessToken: seal(TEST_SECRET, credentialContext(owners[0], connectionId, 1, "sheets:access"), "drive-e2e-short-lived"), refreshToken: seal(TEST_SECRET, credentialContext(owners[0], connectionId, 1, "sheets:refresh"), "private-never-send-refresh"), expiresAt: new Date(Date.now() + 3600000) });
    await page.reload(); await page.getByRole("button", { name: "Adicionar do Google Drive", exact: true }).click();
    await expect(page).toHaveURL(/\/drive\/[0-9a-f-]{36}$/); const shortcutPath = new URL(page.url()).pathname;
    await expect(page.getByRole("heading", { name: "Arquivo real de teste", exact: true })).toBeVisible(); await expect(page.locator("main")).not.toContainText("Untrusted picker title");
    await page.getByLabel("Nome do atalho", { exact: true }).fill("Dinheiro");
    await page.getByLabel("Ícone", { exact: true }).selectOption("sheet"); await page.getByLabel("Cor", { exact: true }).selectOption("green");
    await page.getByRole("checkbox", { name: "Favorito", exact: true }).check(); await page.getByRole("checkbox", { name: "Mostrar na Home", exact: true }).check();
    await page.getByText("Vincular projetos e habilidades", { exact: true }).click(); await page.getByRole("checkbox", { name: "Projeto do arquivo", exact: true }).check(); await page.getByRole("checkbox", { name: "Habilidade do arquivo", exact: true }).check();
    await page.getByRole("button", { name: "Salvar atalho", exact: true }).click(); await expect(page.getByRole("status")).toContainText("Atalho salvo.");
    await page.getByRole("button", { name: "Atualizar informações", exact: true }).click(); await expect(page.getByText("Informações atualizadas.", { exact: true })).toBeVisible(); await expect(page.getByLabel("Nome do atalho", { exact: true })).toHaveValue("Dinheiro");
    await page.goto("/"); await expect(page.getByRole("region", { name: "Seus arquivos", exact: true })).toContainText("Dinheiro");
    for (const path of ["/projects/" + project, "/skills/" + skill]) { await page.goto(path); await expect(page.getByRole("region", { name: "Arquivos vinculados", exact: true })).toContainText("Dinheiro"); }
    await page.goto("/drive?view=favorites"); await expect(page.getByRole("heading", { name: "Dinheiro", exact: true })).toBeVisible();
    const row = (await db.select().from(s.driveShortcuts).where(eq(s.driveShortcuts.userId, owners[0])))[0];
    const opened = await context.request.get("/api/integrations/google/drive/open?id=" + row.id, { maxRedirects: 0 }); expect(opened.status()).toBe(303); expect(opened.headers().location).toBe("https://drive.google.com/file/d/drive_e2e_file/view");
    expect(opened.headers()["cache-control"]).toBe("private, no-store");
    await page.goto("/drive?view=recent"); await expect(page.getByRole("heading", { name: "Dinheiro", exact: true })).toBeVisible();
    await page.goto("/drive/groups/new"); await page.getByLabel("Nome do grupo", { exact: true }).fill("Trabalho"); await page.getByRole("button", { name: "Salvar grupo", exact: true }).click(); await expect(page).toHaveURL(/\/drive\/groups\/[0-9a-f-]{36}$/); const groupPath = new URL(page.url()).pathname, groupId = groupPath.split("/").at(-1)!;
    await page.goto(shortcutPath); await page.getByLabel("Grupo", { exact: true }).selectOption(groupId); await page.getByRole("button", { name: "Salvar atalho", exact: true }).click(); await expect(page.getByRole("status")).toContainText("Atalho salvo.");
    await page.goto("/drive?group=" + groupId); await expect(page.getByRole("heading", { name: "Dinheiro", exact: true })).toBeVisible();
    await page.evaluate(() => { (window as Window & { nextDriveItem?: string }).nextDriveItem = "drive_e2e_folder"; });
    await page.getByRole("button", { name: "Adicionar do Google Drive", exact: true }).click(); await expect(page.getByRole("heading", { name: "Pasta de teste", exact: true })).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.goto("/drive"); await page.setViewportSize({ width: 390, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); await page.screenshot({ path: info.outputPath("drive-mobile.png"), fullPage: true });
    await page.goto(groupPath); await page.getByRole("link", { name: "Remover este registro", exact: true }).click(); await page.getByRole("button", { name: "Remover Trabalho", exact: true }).click(); await page.getByRole("checkbox", { name: "Entendo e quero remover este registro.", exact: true }).check(); await page.getByRole("button", { name: "Remover definitivamente", exact: true }).click(); await expect(page.getByText("Nenhum registro nesta página.", { exact: true })).toBeVisible();
    await page.goto(shortcutPath); await expect(page.getByLabel("Grupo", { exact: true })).toHaveValue("");
    const otherToken = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId: owners[1], token: otherToken, expiresAt: new Date(Date.now() + 3600000) });
    const otherSigned = await serializeSignedCookie("better-auth.session_token", otherToken, TEST_SECRET, { path: "/" }); const other = await context.browser()!.newContext(); await other.addCookies([{ name: "better-auth.session_token", value: otherSigned.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]); const foreign = await other.newPage(); await foreign.goto(shortcutPath); await expect(foreign.getByRole("heading", { name: "Esta página não foi encontrada.", exact: true })).toBeVisible(); await other.close();
    await page.getByRole("link", { name: "Remover este registro", exact: true }).click(); await page.getByRole("button", { name: "Remover Dinheiro", exact: true }).click(); await page.getByRole("checkbox", { name: "Entendo e quero remover este registro.", exact: true }).check(); await page.getByRole("button", { name: "Remover definitivamente", exact: true }).click(); await expect(page.getByText("Nenhum registro nesta página.", { exact: true })).toBeVisible();
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.driveShortcuts, s.driveGroups, s.skills, s.projects, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
