import { randomUUID } from "node:crypto";
import { test, expect } from "./existing-workspace";
import { serializeSignedCookie } from "better-call";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { TEST_SECRET } from "../../playwright.daily.config";
import { shiftDate, todayIn } from "../../src/features/daily/domain";

test("personal ranks and export: history, unique daily XP, downloads and account privacy", async ({ page, context }, info) => {
  test.setTimeout(60000);
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], task = randomUUID(), today = todayIn("America/Sao_Paulo"); let seeded = false;
  async function signIn(userId: string) {
    const token = randomUUID(); await db.insert(s.session).values({ id: randomUUID(), userId, token, expiresAt: new Date(Date.now() + 3600000) });
    const signed = await serializeSignedCookie("better-auth.session_token", token, TEST_SECRET, { path: "/" }); await context.clearCookies(); await context.addCookies([{ name: "better-auth.session_token", value: signed.split(";")[0].split("=").slice(1).join("="), url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Lax" }]);
  }
  try {
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Progress", email: `${id}@example.com`, emailVerified: true }))); seeded = true;
    await db.insert(s.account).values(owners.map(userId => ({ id: randomUUID(), userId, providerId: "google", accountId: userId, accessToken: `credential-marker-${userId}` })));
    await db.insert(s.tasks).values([1, 2, 3, 4, 5, 6].map(offset => ({ id: randomUUID(), userId: owners[0], title: `Histórico ${offset}`, scheduledDate: shiftDate(today, -offset), status: "done" as const, completedAt: new Date(`${shiftDate(today, -offset)}T15:00:00Z`) })));
    await db.insert(s.tasks).values({ id: task, userId: owners[0], title: "Ação de hoje", scheduledDate: today });
    await db.insert(s.journalEntries).values({ id: randomUUID(), userId: owners[0], date: today, title: "Privado", body: "private-journal-marker" });
    await signIn(owners[0]); await page.goto("/progress"); await expect(page.locator(".progression-summary")).toContainText("60 XP"); await expect(page.locator(".progression-summary")).toContainText("1 dia ativo até o nível 3");
    await page.goto("/"); await page.getByRole("button", { name: "Concluir Ação de hoje", exact: true }).click();
    const summary = page.locator(".progression-summary"); await expect(summary).toContainText("70 XP"); await expect(summary).toContainText("Criando ritmo");
    await page.getByRole("button", { name: "Reabrir Ação de hoje", exact: true }).click(); await expect(summary).toContainText("60 XP"); await page.getByRole("button", { name: "Concluir Ação de hoje", exact: true }).click(); await expect(summary).toContainText("70 XP");
    await page.goto("/progress"); await page.setViewportSize({ width: 390, height: 844 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy(); await page.screenshot({ path: info.outputPath("personal-rank-mobile.png"), fullPage: false });
    await page.getByRole("button", { name: "Ajuda: Níveis e XP", exact: true }).click(); await expect(page.getByRole("dialog", { name: "Ajuda: Níveis e XP", exact: true })).toContainText("uma única vez"); await page.keyboard.press("Escape");
    await page.goto("/settings"); const downloadPromise = page.waitForEvent("download"); await page.getByRole("button", { name: "Exportar JSON", exact: true }).click(); const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/personal-os-dados-.*\.json$/);
    const stream = await download.createReadStream(), chunks: Buffer[] = []; for await (const chunk of stream!) chunks.push(Buffer.from(chunk)); const raw = Buffer.concat(chunks).toString("utf8"), data = JSON.parse(raw);
    expect(data.profile.id).toBe(owners[0]); expect(data.datasets.tasks).toHaveLength(7); expect(data.datasets.journal[0].body).toBe("private-journal-marker"); expect(raw).not.toContain("credential-marker-");
    const zipPromise = page.waitForEvent("download"); await page.getByRole("button", { name: "Exportar CSV", exact: true }).click(); const zip = await zipPromise; expect(zip.suggestedFilename()).toMatch(/\.zip$/); expect(await zip.failure()).toBeNull();
    const denied = await page.request.get("/api/account/export?format=json", { headers: { "sec-fetch-site": "cross-site" } }); expect(denied.status()).toBe(403);
    await signIn(owners[1]); const other = await page.request.get("/api/account/export?format=json"); expect(other.status()).toBe(200); expect(other.headers()["cache-control"]).toContain("no-store"); const otherData = await other.json(); expect(otherData.datasets.tasks).toHaveLength(0); expect(JSON.stringify(otherData)).not.toContain("private-journal-marker");
    await page.goto("/progress"); await expect(page.locator(".progression-summary")).toContainText("0 XP"); await expect(page.locator(".progression-summary")).toContainText("Primeiros passos");
    await context.clearCookies(); expect((await page.request.get("/api/account/export?format=json")).status()).toBe(401);
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.journalEntries, s.taskEvents, s.tasks, s.financeCategories, s.personalValues, s.areas]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
