import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { journalFilters } from "../../src/features/journal/domain";
import { listJournal, readJournal, saveJournal, toggleJournalArchive } from "../../src/features/journal/repository";
import { listRemovableRecords, removeRecord } from "../../src/features/removal/repository";

test("journal: private search, atomic links, concurrent editing, archive and safe removal", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], area = randomUUID(), project = randomUUID(), goal = randomUUID(), review = randomUUID(), foreign = randomUUID(), foreignArea = randomUUID();
  let seeded = false;
  const input = { id: "", expectedVersion: 0, date: "2026-12-06", title: "", body: "Aprendizado privado com %_literal", kind: "learning", areaId: area, goalIds: [goal], projectIds: [project], reviewIds: [review] };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Journal", email: `${id}@example.com`, emailVerified: true }))); seeded = true;
    await db.insert(s.areas).values([{ id: area, userId: owners[0], name: "Estudo", code: "study", sortOrder: 0 }, { id: foreignArea, userId: owners[1], name: "Outra área", code: "study", sortOrder: 0 }]);
    await db.insert(s.projects).values([{ id: project, userId: owners[0], areaId: area, title: "Projeto", description: "" }, { id: foreign, userId: owners[1], areaId: foreignArea, title: "Outro projeto", description: "" }]);
    await db.insert(s.goals).values({ id: goal, userId: owners[0], areaId: area, title: "Meta", description: "", horizonMonths: 6 });
    await db.insert(s.reviews).values({ id: review, userId: owners[0], type: "weekly", startsOn: "2026-11-30", endsOn: "2026-12-06", timezone: "America/Sao_Paulo", answers: { wins: "", challenges: "", lessons: "", nextSteps: "" } });
    const id = await saveJournal(db, owners[0], input);
    assert.equal((await readJournal(db, owners[0], id))!.entry.body, input.body); assert.equal(await readJournal(db, owners[1], id), undefined);
    assert.equal((await listJournal(db, owners[0], journalFilters.parse({ q: "%_literal", project, goal, review }))).length, 1);
    assert.equal((await listJournal(db, owners[1], journalFilters.parse({ q: "privado" }))).length, 0);
    assert.equal((await listJournal(db, owners[0], journalFilters.parse({ q: "%_absent" }))).length, 0);
    await assert.rejects(saveJournal(db, owners[0], { ...input, id, expectedVersion: 1, body: "Não deve salvar", projectIds: [foreign] }));
    assert.equal((await readJournal(db, owners[0], id))!.entry.version, 1);
    await assert.rejects(saveJournal(db, owners[1], { ...input, id, expectedVersion: 1 }));
    const outcomes = await Promise.allSettled(["Novo A", "Novo B"].map(body => saveJournal(db, owners[0], { ...input, id, expectedVersion: 1, body })));
    assert.equal(outcomes.filter(r => r.status === "fulfilled").length, 1, outcomes.map(r => r.status === "rejected" ? String(r.reason) : "saved").join("; "));
    const staleToken = (await listRemovableRecords(db, owners[0], "journal", 1, id)).items[0].token;
    await toggleJournalArchive(db, owners[0], { id, expectedVersion: 2, operation: "archive" });
    assert.equal((await listJournal(db, owners[0], journalFilters.parse({}))).length, 0);
    assert.equal((await listJournal(db, owners[0], journalFilters.parse({ state: "archived" }))).length, 1);
    await assert.rejects(saveJournal(db, owners[0], { ...input, id, expectedVersion: 3 }));
    await assert.rejects(removeRecord(db, owners[0], { kind: "journal", id, token: staleToken, confirm: "yes" }));
    await toggleJournalArchive(db, owners[0], { id, expectedVersion: 3, operation: "restore" });
    const getToken = async (kind: "journal" | "project" | "goal" | "review", target: string) => (await listRemovableRecords(db, owners[0], kind, 1, target)).items[0].token;
    await removeRecord(db, owners[0], { kind: "project", id: project, token: await getToken("project", project), confirm: "yes" });
    await removeRecord(db, owners[0], { kind: "goal", id: goal, token: await getToken("goal", goal), confirm: "yes" });
    await removeRecord(db, owners[0], { kind: "review", id: review, token: await getToken("review", review), confirm: "yes" });
    const remaining = (await readJournal(db, owners[0], id))!; assert.deepEqual(remaining.goalIds, []); assert.deepEqual(remaining.projectIds, []); assert.deepEqual(remaining.reviewIds, []);
    await removeRecord(db, owners[0], { kind: "journal", id, token: await getToken("journal", id), confirm: "yes" });
    assert.equal(await readJournal(db, owners[0], id), undefined);
    const largeId = await saveJournal(db, owners[0], { ...input, title: "Texto extenso", body: "á".repeat(100000), goalIds: [], projectIds: [], reviewIds: [] });
    assert.equal((await readJournal(db, owners[0], largeId))!.entry.body.length, 100000);
    await db.insert(s.journalEntries).values(Array.from({ length: 31 }, (_, index) => ({ id: randomUUID(), userId: owners[0], date: input.date, title: `Nota ${index}`, body: "Texto privado" })));
    const firstPage = await listJournal(db, owners[0], journalFilters.parse({})), nextPage = await listJournal(db, owners[0], journalFilters.parse({ page: 2 }));
    assert.equal(firstPage.length, 31); assert.equal(nextPage.length, 2); assert.equal("body" in firstPage[0], false);
  } finally {
    try { for (const owner of seeded ? owners : []) {
      for (const table of [s.journalEntries, s.reviewEvents, s.reviews, s.projects, s.goals, s.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    } } finally { await client.end(); }
  }
});
