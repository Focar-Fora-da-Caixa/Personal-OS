import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { searchAccount } from "../../src/features/search/repository";

test("global search: every kind, private metadata, review history, literal matches, archive parents and stable pagination", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], areas = [randomUUID(), randomUUID()], skills = [randomUUID(), randomUUID()], reviews = [randomUUID(), randomUUID()], materials = [randomUUID(), randomUUID()], tasks = [randomUUID(), randomUUID()];
  let seeded = false;
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Search", email: id + "@example.com", emailVerified: true }))); seeded = true;
    for (const [index, userId] of owners.entries()) {
      await db.insert(s.identityTraits).values({ id: randomUUID(), userId, name: "Horizonte identidade", practice: "Private-identity-sentinel" });
      await db.insert(s.areas).values({ id: areas[index], userId, name: "Horizonte área", code: "search", sortOrder: 0 });
      await db.insert(s.projects).values({ id: randomUUID(), userId, areaId: areas[index], title: "Horizonte projeto", description: "Descrição privada" });
      await db.insert(s.goals).values({ id: randomUUID(), userId, areaId: areas[index], title: "Horizonte meta", dueDate: "2027-01-01" });
      await db.insert(s.habits).values({ id: randomUUID(), userId, areaId: areas[index], name: "Horizonte hábito", startedOn: "2026-12-01" });
      await db.insert(s.tasks).values({ id: tasks[index], userId, title: "Horizonte", description: "Somente conteúdo privado %_literal", scheduledDate: "2026-12-06" });
      await db.insert(s.skills).values({ id: skills[index], userId, areaId: areas[index], name: "Horizonte habilidade", objective: "", studyPlan: "", currentLevel: "", desiredLevel: "" });
      await db.insert(s.skillResources).values({ id: materials[index], userId, skillId: skills[index], label: "Horizonte material", url: "https://example.com" });
      await db.insert(s.journalEntries).values({ id: randomUUID(), userId, date: "2026-12-06", title: "Nota reservada", body: "Horizonte Private-body-sentinel" });
      await db.insert(s.reviews).values({ id: reviews[index], userId, type: "weekly", startsOn: "2026-11-30", endsOn: "2026-12-06", timezone: "America/Sao_Paulo", answers: { wins: "", challenges: "", lessons: "", nextSteps: "" } });
      await db.insert(s.reviewEvents).values({ id: randomUUID(), userId, reviewId: reviews[index], kind: "reopened", reviewVersion: 1, templateVersion: 1, answers: { wins: "", challenges: "", lessons: "Horizonte Historical-private-sentinel", nextSteps: "" } });
      await db.insert(s.driveShortcuts).values({ id: randomUUID(), userId, fileId: "file_" + index, label: "Horizonte arquivo", originalName: "Arquivo", mimeType: "application/pdf", verifiedAt: new Date() });
    }
    const all = await searchAccount(db, owners[0], { q: "horizonte" });
    assert.equal(all.length, 11); assert.ok(all.every(group => group.items.length === 1));
    assert.equal(all.find(group => group.kind === "task")!.items[0].id, tasks[0]);
    assert.equal(all.find(group => group.kind === "task")!.items[0].date, "2026-12-06");
    assert.equal(all.find(group => group.kind === "material")!.items[0].href, "/skills/" + skills[0] + "#material-" + materials[0]);
    assert.equal(all.find(group => group.kind === "review")!.items[0].title, "Revisão semanal");
    assert.ok(!JSON.stringify(all).includes("sentinel")); assert.ok(!JSON.stringify(all).includes("Somente conteúdo"));
    assert.ok(all.flatMap(group => group.items).every(item => !("body" in item) && !("answers" in item)));
    await db.insert(s.tasks).values({ id: randomUUID(), userId: owners[1], title: "Only-other-account", description: "Otherprivate" });
    assert.ok((await searchAccount(db, owners[0], { q: "Only-other-account" })).every(group => !group.items.length));
    assert.equal((await searchAccount(db, owners[0], { q: "%_literal", kind: "task" }))[0].items.length, 1);
    assert.equal((await searchAccount(db, owners[0], { q: "%_absent" }))[0].items.length, 0);
    assert.ok((await searchAccount(db, owners[0], { q: "' OR 1=1" })).every(group => !group.items.length));
    await db.update(s.tasks).set({ archivedAt: new Date() }).where(eq(s.tasks.id, tasks[0]));
    await db.update(s.skills).set({ archivedAt: new Date() }).where(eq(s.skills.id, skills[0]));
    assert.equal((await searchAccount(db, owners[0], { q: "horizonte", kind: "task" }))[0].items.length, 0);
    const archived = await searchAccount(db, owners[0], { q: "horizonte", state: "archived" });
    assert.equal(archived.find(group => group.kind === "material")!.items[0].archived, true);
    assert.equal(archived.find(group => group.kind === "task")!.items[0].archived, true);
    assert.equal(archived.find(group => group.kind === "review")!.items.length, 0);
    assert.equal(archived.find(group => group.kind === "file")!.items.length, 0);
    const sameTime = new Date("2026-12-06T12:00:00Z");
    await db.insert(s.tasks).values(Array.from({ length: 27 }, (_, index) => ({ id: randomUUID(), userId: owners[0], title: index === 0 ? "Pagination" : index === 1 ? "Pagination title" : "Body-only " + index, description: "Pagination", updatedAt: sameTime })));
    const broad = (await searchAccount(db, owners[0], { q: "Pagination" })).find(group => group.kind === "task")!;
    assert.equal(broad.items.length, 5); assert.equal(broad.hasMore, true);
    const first = (await searchAccount(db, owners[0], { q: "Pagination", kind: "task" }))[0], next = (await searchAccount(db, owners[0], { q: "Pagination", kind: "task", page: 2 }))[0];
    assert.equal(first.items.length, 20); assert.equal(first.hasMore, true); assert.equal(next.items.length, 7);
    assert.equal(first.items[0].title, "Pagination"); assert.equal(first.items[1].title, "Pagination title");
    assert.equal(new Set([...first.items, ...next.items].map(item => item.id)).size, 27);
    const repeated = (await searchAccount(db, owners[0], { q: "Pagination", kind: "task" }))[0]; assert.deepEqual(first, repeated);
    await assert.rejects(searchAccount(db, owners[0], { q: "a" }));
  } finally {
    try { for (const userId of seeded ? owners : []) {
      for (const table of [s.identityTraits, s.driveShortcuts, s.skills, s.reviewEvents, s.reviews, s.journalEntries, s.tasks, s.habits, s.goals, s.projects, s.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(s.user).where(eq(s.user.id, userId));
    } } finally { await client.end(); }
  }
});
