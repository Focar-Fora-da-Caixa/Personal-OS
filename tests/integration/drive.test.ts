import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { sheetsConnection } from "../../src/features/sheets/connection";
import { FILE_SCOPE } from "../../src/features/sheets/domain";
import { selectDriveFile, refreshDriveFile } from "../../src/features/drive/service";
import { driveOptions, homeDrive, listDrive, readDriveShortcut, saveDriveGroup, saveDriveShortcut } from "../../src/features/drive/repository";
import { listRemovableRecords, removeRecord } from "../../src/features/removal/repository";
import { readAccountExport } from "../../src/features/data-export/repository";

test("Drive: shared OAuth destination, verified selection, owner isolation, local edits, disconnect fences and safe removal", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], areas = [randomUUID(), randomUUID()], projects = [randomUUID(), randomUUID()], skill = randomUUID(), sessionId = randomUUID();
  const config = { BETTER_AUTH_URL: "https://personal.example", BETTER_AUTH_SECRET: "drive-test-secret".repeat(5), GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret" };
  const email = owners[0] + "@example.com"; let state = "", seeded = false, calls = 0;
  const provider = {
    async authorize(_config: typeof config, value: string) { state = value; return "https://accounts.google.com/o/oauth2/auth"; },
    async exchange() { return { accessToken: "drive-access", refreshToken: "drive-refresh", expiresIn: 3600, scopes: [FILE_SCOPE], subject: "drive-owner", email, emailVerified: true }; },
    async refresh() { return { accessToken: "drive-access", expiresIn: 3600, scopes: [FILE_SCOPE] }; },
  };
  const transport: typeof fetch = async (input, options) => {
    calls++; assert.equal(options?.method, "GET"); assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer drive-access");
    const file = new URL(String(input)).pathname.split("/").at(-1)!;
    return Response.json({ id: file, name: file === "folder_123" ? "Pasta original" : "Arquivo original %_literal", mimeType: file === "folder_123" ? "application/vnd.google-apps.folder" : "application/pdf", modifiedTime: "2026-12-06T10:00:00Z" });
  };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Drive", email: id + "@example.com", emailVerified: true }))); seeded = true;
    await db.insert(s.account).values({ id: randomUUID(), userId: owners[0], providerId: "google", accountId: "drive-owner" });
    await db.insert(s.session).values({ id: sessionId, userId: owners[0], token: randomUUID(), expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.areas).values(areas.map((id, index) => ({ id, userId: owners[index], name: "Estudo", code: "study", sortOrder: 0 })));
    await db.insert(s.projects).values(projects.map((id, index) => ({ id, userId: owners[index], areaId: areas[index], title: "Projeto" })));
    await db.insert(s.skills).values({ id: skill, userId: owners[0], areaId: areas[0], name: "Habilidade", objective: "", currentLevel: "", desiredLevel: "", studyPlan: "" });
    await assert.rejects(sheetsConnection.beginAuthorization(db, config, owners[0], sessionId, email, provider, "https://evil.example"));
    await sheetsConnection.beginAuthorization(db, config, owners[0], sessionId, email, provider, "/drive");
    const finished = await sheetsConnection.finishAuthorizationWithReturn(db, config, owners[0], sessionId, email, new URLSearchParams({ state, code: "one-use" }), provider);
    assert.deepEqual(finished, { status: "connected", returnTo: "/drive" });
    await assert.rejects(sheetsConnection.finishAuthorizationWithReturn(db, config, owners[0], sessionId, email, new URLSearchParams({ state, code: "one-use" }), provider));
    const status = await sheetsConnection.connectionStatus(db, owners[0]);
    const ids = await Promise.all([selectDriveFile(db, config, owners[0], "file_123", status.version, null, transport), selectDriveFile(db, config, owners[0], "file_123", status.version, null, transport)]);
    assert.equal(ids[0], ids[1]); const id = ids[0];
    assert.equal((await listDrive(db, owners[0])).length, 1);
    assert.equal(await readDriveShortcut(db, owners[1], id), undefined);
    const group = await saveDriveGroup(db, owners[0], { id: "", expectedVersion: 0, name: "Estudo", sortOrder: 1 });
    const foreignGroup = await saveDriveGroup(db, owners[1], { id: "", expectedVersion: 0, name: "Privado", sortOrder: 0 });
    const input = { id, expectedVersion: 1, label: "Meu atalho", groupId: group, icon: "book", color: "purple", favorite: true, showOnHome: true, sortOrder: 10, projectIds: [projects[0]], skillIds: [skill] };
    await assert.rejects(saveDriveShortcut(db, owners[0], { ...input, projectIds: [projects[1]] }));
    await assert.rejects(saveDriveShortcut(db, owners[0], { ...input, groupId: foreignGroup }));
    const edits = await Promise.allSettled([saveDriveShortcut(db, owners[0], input), saveDriveShortcut(db, owners[0], input)]);
    assert.equal(edits.filter(result => result.status === "fulfilled").length, 1);
    await selectDriveFile(db, config, owners[0], "file_123", status.version, null, transport);
    assert.equal((await readDriveShortcut(db, owners[0], id))!.shortcut.label, "Meu atalho");
    assert.equal((await readDriveShortcut(db, owners[0], id))!.shortcut.version, 2);
    assert.equal((await listDrive(db, owners[0], { q: "%_literal", view: "favorites", group })).length, 1);
    assert.equal((await listDrive(db, owners[0], { q: "%_absent" })).length, 0);
    assert.equal((await listDrive(db, owners[0], { view: "recent" })).length, 0);
    assert.equal((await homeDrive(db, owners[0])).length, 1);
    assert.equal((await driveOptions(db, owners[1])).skills.length, 0);
    const callsBefore = calls;
    await assert.rejects(refreshDriveFile(db, config, owners[1], id, true, transport)); assert.equal(calls, callsBefore);
    assert.equal(await refreshDriveFile(db, config, owners[0], id, true, transport), "https://drive.google.com/file/d/file_123/view");
    assert.equal((await listDrive(db, owners[0], { view: "recent" })).length, 1);
    const exported = await readAccountExport(db, owners[0]); assert.equal(exported.datasets.driveShortcuts.length, 1); assert.equal(exported.datasets.driveProjects.length, 1); assert.equal(JSON.stringify(exported).includes("drive-refresh"), false);
    const token = async (kind: "drive-group" | "drive-shortcut" | "skill" | "project", target: string) => (await listRemovableRecords(db, owners[0], kind, 1, target)).items[0].token;
    const stale = await token("drive-group", group);
    await saveDriveShortcut(db, owners[0], { ...input, expectedVersion: 2, sortOrder: 2 });
    await assert.rejects(removeRecord(db, owners[0], { kind: "drive-group", id: group, token: stale, confirm: "yes" }));
    await removeRecord(db, owners[0], { kind: "drive-group", id: group, token: await token("drive-group", group), confirm: "yes" });
    assert.equal((await readDriveShortcut(db, owners[0], id))!.shortcut.groupId, null);
    await removeRecord(db, owners[0], { kind: "project", id: projects[0], token: await token("project", projects[0]), confirm: "yes" });
    await removeRecord(db, owners[0], { kind: "skill", id: skill, token: await token("skill", skill), confirm: "yes" });
    assert.deepEqual((await readDriveShortcut(db, owners[0], id))!.projectIds, []); assert.deepEqual((await readDriveShortcut(db, owners[0], id))!.skillIds, []);
    const folder = await selectDriveFile(db, config, owners[0], "folder_123", status.version, null, transport);
    assert.equal(await refreshDriveFile(db, config, owners[0], folder, true, transport), "https://drive.google.com/drive/folders/folder_123");
    await assert.rejects(selectDriveFile(db, config, owners[0], "denied", status.version, null, async () => new Response("", { status: 403 })));
    await assert.rejects(selectDriveFile(db, config, owners[0], "race", status.version, null, async () => { await sheetsConnection.disconnect(db, owners[0]); return Response.json({ id: "race", name: "Must not persist", mimeType: "application/pdf" }); }));
    assert.equal((await listDrive(db, owners[0], { q: "Must not persist" })).length, 0);
    assert.equal((await listDrive(db, owners[0])).length, 2);
    await removeRecord(db, owners[0], { kind: "drive-shortcut", id, token: await token("drive-shortcut", id), confirm: "yes" });
    assert.equal(await readDriveShortcut(db, owners[0], id), undefined);
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.driveShortcuts, s.driveGroups, s.skills, s.projects, s.areas]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
