import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import * as s from "../../src/lib/db/schema";
import { readAreas, readAreaWorkspace } from "../../src/features/areas/repository";

test("area workspace: owner isolation, direct/project membership, unique counts, archives and pagination", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), area = randomUUID(), secondArea = randomUUID(), project = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: "Area test", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.areas).values([{ id: area, userId: owner, sortOrder: 0, code: "work", name: "Business" }, { id: secondArea, userId: owner, sortOrder: 1, code: "second", name: "Another area" }]);
    await db.insert(s.projects).values({ id: project, userId: owner, areaId: area, title: "Deliverable" });
    await db.insert(s.tasks).values([
      { id: randomUUID(), userId: owner, areaId: area, projectId: project, title: "Both links", status: "done", completedAt: new Date() },
      { id: randomUUID(), userId: owner, areaId: null, projectId: project, title: "Project only" },
      { id: randomUUID(), userId: owner, areaId: secondArea, projectId: project, title: "Cross area" },
      { id: randomUUID(), userId: owner, areaId: area, title: "Canceled", status: "canceled" },
      { id: randomUUID(), userId: owner, areaId: area, title: "Archived", archivedAt: new Date() },
    ]);
    assert.equal(await readAreaWorkspace(db, other, area), undefined);
    let result = (await readAreaWorkspace(db, owner, area, "tasks"))!;
    assert.equal(result.counts.tasks, 3); assert.equal(result.tasks.length, 3); assert.equal(result.pendingTasks, 2);
    assert.equal(new Set(result.tasks.map(row => row.task.id)).size, 3);
    assert.equal((await readAreas(db, owner)).find(row => row.id === area)!.counts.tasks, 3);
    assert.equal((await readAreaWorkspace(db, owner, secondArea, "tasks"))!.counts.tasks, 1);
    await db.update(s.projects).set({ archivedAt: new Date() }).where(eq(s.projects.id, project));
    result = (await readAreaWorkspace(db, owner, area, "tasks"))!;
    assert.equal(result.counts.tasks, 1); assert.equal(result.counts.projects, 0);
    await db.insert(s.goals).values(Array.from({ length: 21 }, (_, i) => ({ id: randomUUID(), userId: owner, areaId: area, title: `Goal ${i}` })));
    result = (await readAreaWorkspace(db, owner, area, "goals", 9999))!;
    assert.equal(result.page, 2); assert.equal(result.goals.length, 1); assert.equal(result.counts.goals, 21);
    assert.equal((await readAreaWorkspace(db, owner, area, "goals", NaN))!.page, 1);
    await db.update(s.areas).set({ archivedAt: new Date() }).where(eq(s.areas.id, area));
    assert.ok((await readAreaWorkspace(db, owner, area))!.area.archivedAt);
  } finally {
    for (const table of [s.tasks, s.projects, s.goals, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    for (const id of [owner, other]) await db.delete(s.user).where(eq(s.user.id, id));
    await client.end();
  }
});
