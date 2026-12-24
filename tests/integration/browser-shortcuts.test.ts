import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { authorizeExtension, exchangeExtensionCode, authenticateExtension, readExtensionBootstrap, revokeExtensionSession, challengeFor } from "../../src/features/browser-extension/repository";
import { shortcutCommand } from "../../src/features/browser-shortcuts/domain";
import { changeBrowserShortcuts, readBrowserShortcuts } from "../../src/features/browser-shortcuts/repository";
import { readAccountExport } from "../../src/features/data-export/repository";
test("Pepu shortcuts: explicit scope, tenant isolation, replay, conflicts, folder removal, export and revoked writes", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), folderId = randomUUID(), linkId = randomUUID();
  const issue = async (userId: string, scoped: boolean) => { const verifier = randomBytes(32).toString("base64url"), grant = await authorizeExtension(db, userId, { request: randomUUID(), challenge: challengeFor(verifier), ...(scoped ? { scope: "shortcuts" } : {}) }); const credentials = await exchangeExtensionCode(db, { code: grant.code, verifier }); return (await authenticateExtension(db, `Bearer ${credentials.token}`))!; };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: "Shortcut test", email: `${id}@example.com`, emailVerified: true })));
    const legacy = await issue(owner, false), session = await issue(owner, true), foreign = await issue(other, true);
    const command = (value: unknown) => changeBrowserShortcuts(db, owner, session.id, shortcutCommand.parse(value));
    const folder = { operation: "save-folder", id: folderId, expectedVersion: 0, name: "Trabalho" };
    await assert.rejects(changeBrowserShortcuts(db, owner, legacy.id, shortcutCommand.parse(folder)), /Reconecte/);
    await command(folder); await command(folder); assert.equal((await readBrowserShortcuts(db, owner)).folders.length, 1);
    const link = { operation: "save-link", id: linkId, expectedVersion: 0, title: "Meu botão", url: "https://example.com/", folderId };
    await command(link); await command(link); assert.equal((await readBrowserShortcuts(db, owner)).links.length, 1);
    await assert.rejects(changeBrowserShortcuts(db, other, foreign.id, shortcutCommand.parse({ ...link, id: randomUUID() })), /pasta da sua conta/);
    await assert.rejects(changeBrowserShortcuts(db, other, session.id, shortcutCommand.parse(folder)), /Reconecte/);
    const attempts = await Promise.allSettled(["Nome A", "Nome B"].map(title => command({ ...link, title, expectedVersion: 1 })));
    assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
    await assert.rejects(command({ ...link, title: "stale", expectedVersion: 1 }), /mudou/);
    assert.equal((await readExtensionBootstrap(db, owner, false)).shortcuts, undefined);
    assert.equal((await readExtensionBootstrap(db, owner, true)).shortcuts?.links.length, 1);
    assert.equal((await readExtensionBootstrap(db, other, true)).shortcuts?.links.length, 0);
    const exported = await readAccountExport(db, owner); assert.equal(exported.counts.browserShortcuts, 1); assert.equal(exported.counts.browserShortcutFolders, 1);
    const removed = await command({ operation: "remove-folder", id: folderId, expectedVersion: 1 }); assert.equal(removed.folders.length, 0); assert.equal(removed.links[0].folderId, null); assert.equal(removed.links[0].version, 3);
    await command({ operation: "remove-link", id: linkId, expectedVersion: 3 }); assert.equal((await readBrowserShortcuts(db, owner)).links.length, 0);
    await revokeExtensionSession(db, owner, session.id); await assert.rejects(command({ ...folder, id: randomUUID() }), /Reconecte/);
  } finally {
    try { for (const id of [owner, other]) { for (const table of [s.browserShortcuts, s.browserShortcutFolders, s.extensionSessions, s.extensionAuthorizations]) await db.delete(table).where(eq(table.userId, id)); await db.delete(s.user).where(eq(s.user.id, id)); } } finally { await client.end(); }
  }
});
