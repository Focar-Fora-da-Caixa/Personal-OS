import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { readConsistency } from "../../src/features/consistency/repository";

test("consistency: local completion dates, owner isolation, deduplication and live recalculation", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], habit = randomUUID(), rule = randomUUID(), first = randomUUID(), second = randomUUID(), log = randomUUID();
  const read = () => readConsistency(db, owners[0], "2026-12-06", "America/Sao_Paulo", 1);
  let seeded = false;
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Constância", email: `${id}@example.com`, emailVerified: true })));
    seeded = true;
    const area = randomUUID(); await db.insert(s.areas).values({ id: area, userId: owners[0], code: "health", name: "Saúde", sortOrder: 0 });
    await db.insert(s.habits).values({ id: habit, userId: owners[0], areaId: area, name: "Hábito", startedOn: "2025-01-01" });
    await db.insert(s.habitSchedules).values({ id: rule, userId: owners[0], habitId: habit, effectiveFrom: "2025-01-01", frequency: "daily", weekdays: [], timezone: "America/Sao_Paulo", target: "1", unit: "vez" });
    await db.insert(s.habitLogs).values([{ id: randomUUID(), userId: owners[0], habitId: habit, scheduleId: rule, date: "2025-01-01", quantity: "1", state: "completed" }, { id: log, userId: owners[0], habitId: habit, scheduleId: rule, date: "2026-12-05", quantity: "1", state: "completed" }]);
    await db.insert(s.habitPauses).values({ id: randomUUID(), userId: owners[0], habitId: habit, startsOn: "2026-12-02", endsOn: "2026-12-02" });
    await db.insert(s.tasks).values([
      { id: first, userId: owners[0], title: "Uma", scheduledDate: "2026-12-05", status: "done", completedAt: new Date("2026-12-05T02:00:00Z") },
      { id: second, userId: owners[0], title: "Duas", scheduledDate: "2026-12-05", status: "done", completedAt: new Date("2026-12-05T04:00:00Z") },
      { id: randomUUID(), userId: owners[0], title: "Sem plano", scheduledDate: null, status: "done", completedAt: new Date("2026-12-03T12:00:00Z") },
      { id: randomUUID(), userId: owners[1], title: "Outra pessoa", scheduledDate: "2026-12-03", status: "done", completedAt: new Date("2026-12-03T12:00:00Z") },
    ]);
    const value = await read(); assert.equal(value.totalActive, 3); assert.equal(value.recent, 2); assert.equal(value.weekActive, 2); assert.equal(value.expected, 27); assert.equal(value.completed, 1); assert.equal(value.milestones[0].reached, true);
    assert.equal((await readConsistency(db, owners[1], "2026-12-06", "America/Sao_Paulo", 1)).totalActive, 1);
    await db.update(s.tasks).set({ archivedAt: new Date() }).where(eq(s.tasks.id, first)); assert.equal((await read()).totalActive, 3);
    await db.update(s.tasks).set({ status: "todo", completedAt: null }).where(eq(s.tasks.id, second)); assert.equal((await read()).totalActive, 3);
    await db.update(s.habitLogs).set({ quantity: "0" }).where(eq(s.habitLogs.id, log)); assert.equal((await read()).totalActive, 2); assert.equal((await read()).completed, 0);
    await db.delete(s.tasks).where(eq(s.tasks.id, first)); assert.equal((await read()).totalActive, 1);
  } finally {
    try { for (const owner of seeded ? owners : []) {
      for (const table of [s.tasks, s.habitLogs, s.habitPauses, s.habitSchedules, s.habits, s.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    }
    } finally { await client.end(); }
  }
});
