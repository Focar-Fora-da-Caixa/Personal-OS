import { test, expect, chromium } from "@playwright/test";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { mkdtemp, cp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { authorizeExtension, authenticateExtension, revokeExtensionSession, challengeFor } from "../../src/features/browser-extension/repository";
import { extensionId } from "../../src/features/browser-extension/domain";

test("new tab: native folders, edits, confirmation, themes, overflow, real PKCE exchange and revoke", async ({}, info) => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid"); expect(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test")).toBeTruthy();
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), dir = await mkdtemp(path.join(tmpdir(), "pepu-extension-test-"));
  await cp(path.resolve("extensions/chrome/dist"), dir, { recursive: true, filter: source => !path.basename(source).startsWith("._") });
  const manifest = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
  // Headless cannot accept the native optional-permission dialog. Pregrant only
  // in this isolated test copy; the shipped manifest retains optional bookmarks.
  manifest.permissions.push("bookmarks"); delete manifest.optional_permissions;
  await writeFile(path.join(dir, "manifest.json"), JSON.stringify(manifest));
  const context = await chromium.launchPersistentContext("", { channel: "chromium", headless: true, args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, "--host-resolver-rules=MAP pepuos.com ~NOTFOUND"] });
  context.setDefaultTimeout(10000); context.setDefaultNavigationTimeout(15000);
  const errors: string[] = [];
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values({ id: owner, name: "Extension test", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.preferences).values({ userId: owner, nickname: "Léo", theme: "dark" });
    await db.insert(s.user).values({ id: other, name: "Other account", email: `${other}@example.com`, emailVerified: true });
    await db.insert(s.preferences).values({ userId: other, nickname: "Outra conta", theme: "light" });
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker"); expect(worker.url()).toContain(extensionId);
    // The only network bridge is to the isolated local test server, never production.
    await context.route("https://pepuos.com/api/v1/extension/**", async route => {
      const response = await route.fetch({ url: route.request().url().replace("https://pepuos.com", "http://127.0.0.1:3100") }); await route.fulfill({ response });
    });
    await context.route("https://pepuos.com/extension/connect?**", route => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Test approval</title><body>Approve</body>" }));
    const page = await context.newPage(); page.on("pageerror", error => { errors.push(error.message); console.error("Extension page error:", error.message); });
    await page.goto(`chrome-extension://${extensionId}/newtab.html`);
    await expect(page.getByRole("button", { name: "Conectar minha conta Pepu" })).toBeVisible();
    await page.getByRole("button", { name: "Do Chrome", exact: true }).click();
    const linked = await page.evaluate(async () => {
      const tree = await chrome.bookmarks.getTree(), parent = tree[0].children![0];
      const folder = await chrome.bookmarks.create({ parentId: parent.id, title: "Trabalho" });
      await chrome.bookmarks.create({ parentId: folder.id, title: "Projeto de ação", url: "https://example.com/projeto" });
      return folder;
    });
    await page.reload(); await page.getByRole("button", { name: "Trabalho", exact: true }).click();
    await expect(page.getByRole("link", { name: "Projeto de ação", exact: true })).toHaveAttribute("href", "https://example.com/projeto");
    await page.getByRole("searchbox").fill("acao"); await expect(page.getByRole("link", { name: "Projeto de ação", exact: true })).toBeVisible(); await page.getByRole("searchbox").fill("");
    await page.getByRole("button", { name: "Editar Projeto de ação", exact: true }).click();
    await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Projeto atualizado"); await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("link", { name: "Projeto atualizado", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Favorito", exact: true }).click(); await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Pepu"); await page.getByRole("textbox", { name: "Endereço", exact: true }).fill("https://pepuos.com/"); await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await page.getByRole("button", { name: "Editar Pepu", exact: true }).click(); await page.getByRole("button", { name: "Remover", exact: true }).click(); await expect(page.getByRole("heading", { name: "Remover do Chrome?" })).toBeVisible(); await page.getByRole("button", { name: "Voltar", exact: true }).click(); await page.getByRole("button", { name: "Cancelar", exact: true }).click(); await expect(page.getByRole("link", { name: "Pepu", exact: true })).toBeVisible();
    // Begin through the actual extension and capture the browser tab it opens.
    const tabPromise = context.waitForEvent("page"); await page.getByRole("button", { name: "Conectar minha conta Pepu" }).click(); const approval = await tabPromise;
    const pending = await page.evaluate(async () => (await chrome.storage.session.get("pendingConnection")).pendingConnection as { request: string; verifier: string });
    const approvalUrl = `https://pepuos.com/extension/connect?${new URLSearchParams({ request: pending.request, challenge: challengeFor(pending.verifier), scope: "shortcuts" })}`;
    // Tabs created by the extension can start navigation before Playwright attaches.
    // Block real DNS above, then navigate the attached page through the local fixture.
    await approval.goto("about:blank"); await approval.goto(approvalUrl);
    const params = new URL(approval.url()).searchParams;
    const grant = await authorizeExtension(db, owner, { request: params.get("request"), challenge: params.get("challenge"), scope: params.get("scope") });
    // The approval page is already intercepted; do not race its initial navigation with reload.
    await expect(approval.locator("body")).toHaveText("Approve");
    const reply = await approval.evaluate(async ({ id, grant }) => chrome.runtime.sendMessage(id, { type: "PEPU_CONNECT", ...grant }), { id: extensionId, grant }); expect(reply).toEqual({ ok: true });
    await page.bringToFront(); await page.reload(); await expect(page.getByRole("heading", { name: /Léo/ })).toBeVisible(); await expect(page.getByRole("navigation", { name: "Etapas do guia" })).toBeVisible();
    await page.getByRole("navigation", { name: "Origem dos atalhos" }).getByRole("button", { name: "Meus atalhos", exact: true }).click();
    await page.getByRole("button", { name: "Adicionar atalho", exact: true }).click();
    await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Meu botão Pepu"); await page.getByRole("textbox", { name: "Endereço", exact: true }).fill("https://example.net/independente"); await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("link", { name: "Meu botão Pepu", exact: true })).toBeVisible();
    expect(await page.evaluate(async () => (await chrome.bookmarks.search({ url: "https://example.net/independente" })).length)).toBe(0);
    await page.getByRole("button", { name: "Nova pasta", exact: true }).click(); await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Pessoal"); await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("button", { name: "Pessoal", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Editar Meu botão Pepu", exact: true }).click(); await page.getByRole("combobox", { name: "Pasta", exact: true }).selectOption({ label: "Pessoal" }); await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByRole("link", { name: "Meu botão Pepu", exact: true })).toHaveCount(0); await page.getByRole("button", { name: "Pessoal", exact: true }).click(); await expect(page.getByRole("link", { name: "Meu botão Pepu", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Editar pasta", exact: true }).click(); await page.getByRole("button", { name: "Remover", exact: true }).click(); await expect(page.getByRole("heading", { name: "Remover do Pepu?" })).toBeVisible(); await page.getByRole("button", { name: "Remover", exact: true }).click();
    await expect(page.getByRole("link", { name: "Meu botão Pepu", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Nova pasta", exact: true }).click(); await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Pessoal"); await page.getByRole("button", { name: "Salvar", exact: true }).click();
    let stored = await page.evaluate(async () => (await chrome.storage.local.get("connection")).connection as { token: string }); expect((await authenticateExtension(db, `Bearer ${stored.token}`))?.userId).toBe(owner);
    // Headless background tabs may suspend requestAnimationFrame indefinitely.
    // Screenshot animation disabling supplies stability without waiting on frames.
    for (const width of [1440, 390]) for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ reducedMotion: "reduce" }); await page.setViewportSize({ width, height: 900 }); await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme); await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1); await page.screenshot({ path: info.outputPath(`${width}-${theme}.png`), fullPage: true, animations: "disabled" });
    }
    await page.reload(); await expect(page.getByRole("link", { name: "Meu botão Pepu", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Configurações da nova aba" }).click();
    const switchTab = context.waitForEvent("page"); await page.getByRole("button", { name: "Trocar conta", exact: true }).click(); const switched = await switchTab;
    const switchPending = await page.evaluate(async () => (await chrome.storage.session.get("pendingConnection")).pendingConnection as { request: string; verifier: string });
    await switched.goto("about:blank"); await switched.goto(`https://pepuos.com/extension/connect?${new URLSearchParams({ request: switchPending.request, challenge: challengeFor(switchPending.verifier), scope: "shortcuts" })}`); await expect(switched.locator("body")).toHaveText("Approve");
    const switchParams = new URL(switched.url()).searchParams, switchGrant = await authorizeExtension(db, other, { request: switchParams.get("request"), challenge: switchParams.get("challenge"), scope: switchParams.get("scope") });
    expect(await switched.evaluate(async ({ id, grant }) => chrome.runtime.sendMessage(id, { type: "PEPU_CONNECT", ...grant }), { id: extensionId, grant: switchGrant })).toEqual({ ok: true });
    await page.bringToFront(); await page.reload(); await expect(page.getByRole("heading", { name: /Outra conta/ })).toBeVisible(); await expect(page.getByRole("heading", { name: /Léo/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Meu botão Pepu", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Do Chrome", exact: true }).click();
    expect(await authenticateExtension(db, `Bearer ${stored.token}`)).toBeNull(); stored = await page.evaluate(async () => (await chrome.storage.local.get("connection")).connection as { token: string });
    await context.setOffline(true); await page.reload(); await expect(page.getByRole("link", { name: "Projeto atualizado", exact: true })).toBeVisible(); await expect(page.getByText(/Guia sem atualização/)).toBeVisible(); await context.setOffline(false);
    const session = await authenticateExtension(db, `Bearer ${stored.token}`); await revokeExtensionSession(db, other, session!.id); await page.evaluate(async () => { const connection = (await chrome.storage.local.get("connection")).connection as Record<string, unknown>; await chrome.storage.local.set({ connection: { ...connection, refreshedAt: 0 } }); }); await page.reload(); await expect(page.getByRole("button", { name: "Conectar minha conta Pepu" })).toBeVisible();
    expect(await page.evaluate(async id => (await chrome.bookmarks.get(id))[0].title, linked.id)).toBe("Trabalho"); expect(errors).toEqual([]);
  } finally {
    await context.close(); await rm(dir, { recursive: true, force: true }); try { for (const id of [owner, other]) { for (const table of [s.browserShortcuts, s.browserShortcutFolders, s.extensionSessions, s.extensionAuthorizations, s.preferences]) await db.delete(table).where(eq(table.userId, id)); await db.delete(s.user).where(eq(s.user.id, id)); } } finally { await client.end(); }
  }
});

test("shipped manifest: first open works without bookmarks permission", async () => {
  const dir = path.resolve("extensions/chrome/dist"), context = await chromium.launchPersistentContext("", { channel: "chromium", headless: true, args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, "--host-resolver-rules=MAP pepuos.com ~NOTFOUND"] });
  try {
    const page = await context.newPage(), errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
    await page.goto(`chrome-extension://${extensionId}/newtab.html`);
    await expect(page.getByRole("button", { name: "Conectar minha conta Pepu" })).toBeVisible(); await page.getByRole("button", { name: "Do Chrome", exact: true }).click(); await expect(page.getByRole("button", { name: "Mostrar favoritos do Chrome" })).toBeVisible();
    expect(await page.evaluate(() => chrome.permissions.contains({ permissions: ["bookmarks"] }))).toBe(false); expect(errors).toEqual([]);
    await page.evaluate(async () => { await chrome.storage.local.set({ connection: { token: "a".repeat(43), expiresAt: new Date(Date.now() + 3600000).toISOString(), refreshedAt: Date.now(), data: { profile: { id: "legacy", name: "Conta anterior", email: "legacy@example.com", theme: "system" }, capabilities: { shortcuts: false }, guide: { enabled: false, generatedAt: new Date().toISOString(), today: "2026-12-24", timezone: "America/Sao_Paulo", stages: [], next: null } } } }); });
    await page.getByRole("navigation", { name: "Origem dos atalhos" }).getByRole("button", { name: "Meus atalhos", exact: true }).click(); await expect(page.getByRole("button", { name: "Conectar atalhos", exact: true })).toBeVisible();

  } finally { await context.close(); }
});
