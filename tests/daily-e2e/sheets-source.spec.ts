import {randomUUID} from "node:crypto";
import {test,expect} from "./existing-workspace";
import {serializeSignedCookie} from "better-call";
import {drizzle} from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {eq} from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import {TEST_SECRET} from "../../playwright.daily.config";
import {credentialContext,seal} from "../../src/features/calendar/crypto";
import {FILE_SCOPE} from "../../src/features/sheets/domain";
test("original sheet: computed summary, source colors, collapsed groups and fresh read without import",async({page,context},info)=>{
 const url=new URL(process.env.DATABASE_URL||'http://invalid');expect(['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname.endsWith('_test')).toBeTruthy();
 const client=await mysql.createConnection({uri:url.toString(),timezone:'Z'}),db=drizzle({client,schema:s,mode:'default'}),owner=randomUUID(),token=randomUUID(),connectionId=randomUUID();
 try{
  await db.insert(s.user).values({id:owner,name:'Teste de visualização',email:`${owner}@example.com`,emailVerified:true});
  await db.insert(s.account).values({id:randomUUID(),userId:owner,providerId:'google',accountId:'source-test-owner'});
  await db.insert(s.session).values({id:randomUUID(),userId:owner,token,expiresAt:new Date(Date.now()+3600000)});
  await db.insert(s.googleSheetsConnections).values({id:connectionId,userId:owner,subject:'source-test-owner',state:'active',generation:1,version:1,scopes:[FILE_SCOPE],accessToken:seal(TEST_SECRET,credentialContext(owner,connectionId,1,'sheets:access'),'original-source-test-token'),expiresAt:new Date(Date.now()+3600000)});
  await db.insert(s.googleSheetBindings).values({userId:owner,spreadsheetId:'original_source_test_file',title:'Finanças de teste',sheetId:7,sheetTitle:'Principal de teste'});
  const signed=await serializeSignedCookie('better-auth.session_token',token,TEST_SECRET,{path:'/'});
  await context.addCookies([{name:'better-auth.session_token',value:signed.split(';')[0].split('=').slice(1).join('='),url:'http://127.0.0.1:3100',httpOnly:true,sameSite:'Lax'}]);
  await page.goto('/finance/sheets/view');await expect(page.getByRole('heading',{name:'Sua planilha financeira.',exact:true})).toBeVisible();
  await page.getByRole('combobox',{name:'Primeiro mês ou coluna',exact:true}).selectOption('1');
  const remaining=page.locator('.source-summary>div').filter({hasText:'Restante'});await expect(remaining).toContainText('R$ 300,00');
  await expect(page.getByRole('rowheader',{name:'Aluguel de teste',exact:true})).toHaveCount(0);
  await page.getByRole('button',{name:'Moradia',exact:true}).click();await expect(page.getByRole('rowheader',{name:'Aluguel de teste',exact:true})).toBeVisible();
  await expect(page.locator('[data-source-row="2"] td').first()).toHaveCSS('background-color','rgb(179, 217, 166)');
  await page.getByRole('button',{name:'Atualizar da planilha',exact:true}).click();await expect(remaining).toContainText('R$ 250,00');
  expect((await db.select().from(s.financePlanValues).where(eq(s.financePlanValues.userId,owner))).length).toBe(0);expect((await db.select().from(s.financeTransactions).where(eq(s.financeTransactions.userId,owner))).length).toBe(0);
  for(const width of [1280,390]){await page.setViewportSize({width,height:1000});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.evaluate(async()=>{window.scrollTo(0,0);await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))});await page.screenshot({path:info.outputPath(`original-${width}.png`),fullPage:false});}
 }finally{for(const table of [s.financeCategories,s.personalValues,s.areas])await db.delete(table).where(eq(table.userId,owner));await db.delete(s.user).where(eq(s.user.id,owner));await client.end();}
});
