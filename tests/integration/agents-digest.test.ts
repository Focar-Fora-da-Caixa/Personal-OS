import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { readToday } from "../../src/features/agents-api/digest";
test("agent digest: timezone, bounded lists, no inferred habit completion and no recurrence materialization", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), area = randomUUID(), now = new Date("2026-12-31T01:30:00Z");
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: "Digest test", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.areas).values({ id: area, userId: owner, name: "Saúde", code: area, sortOrder: 0 });
    await db.insert(s.tasks).values([...Array.from({ length: 12 }, (_, index) => ({ id: randomUUID(), userId: owner, title: `Today ${index}`, scheduledDate: "2026-12-30", status: "todo" as const })), { id: randomUUID(), userId: owner, title: "Overdue", scheduledDate: "2026-12-29", status: "todo" }, { id: randomUUID(), userId: owner, title: "Tomorrow", scheduledDate: "2026-12-31", status: "todo" }, { id: randomUUID(), userId: other, title: "Other private", scheduledDate: "2026-12-30", status: "todo" }]);
    const habitId = randomUUID(); await db.insert(s.habits).values({ id: habitId, userId: owner, areaId: area, name: "Practice", startedOn: "2026-12-01" }); await db.insert(s.habitSchedules).values({ id: randomUUID(), userId: owner, habitId, effectiveFrom: "2026-12-01", frequency: "daily", timezone: "America/Sao_Paulo", weekdays: [], target: "1", unit: "vez" });
    await db.insert(s.taskRecurrenceRules).values({ id: randomUUID(), userId: owner, title: "Not generated", frequency: "daily", weekdays: [], startsOn: "2026-12-01", nextGenerationOn: "2026-12-30", timezone: "America/Sao_Paulo" });
    const goalId = randomUUID(), pausedId = randomUUID(), resetId = randomUUID(), old = new Date("2026-11-01T12:00:00Z");
    const measurement = { measurementType: "quantity" as const, baselineValue: "0", targetValue: "10", currentValue: "0", measurementUnit: "vez", manualProgress: 0 };
    await db.insert(s.goals).values([{ id: goalId, userId: owner, areaId: area, title: "Stale measured goal", status: "active", ...measurement, createdAt: old }, { id: pausedId, userId: owner, areaId: area, title: "Paused sentinel", status: "paused", ...measurement, createdAt: old }, { id: resetId, userId: owner, areaId: area, title: "Reset sentinel", status: "active", ...measurement, createdAt: old }]);
    await db.insert(s.goalProgressEvents).values({ id: randomUUID(), userId: owner, goalId: resetId, kind: "configured", snapshot: measurement, sourceVersion: 1, occurredAt: new Date("2026-12-30T10:00:00Z") });
    const before = (await db.select().from(s.tasks).where(eq(s.tasks.userId, owner))).length;
    const summary = await db.transaction(tx => readToday(tx, owner, "America/Sao_Paulo", 1, now), { isolationLevel: "repeatable read", accessMode: "read only" }); assert.equal(summary.date, "2026-12-30"); assert.equal(summary.stale_goals[0].id, goalId); assert.ok(!JSON.stringify(summary.stale_goals).includes("Paused sentinel")); assert.ok(!JSON.stringify(summary.stale_goals).includes("Reset sentinel")); assert.equal(summary.due_today.length, 10); assert.equal(summary.overdue[0].title, "Overdue"); assert.equal(summary.overdue[0].days_overdue, 1); assert.equal(summary.coverage.ungenerated_recurring_rules, 1); assert.equal(summary.habits_pending_today[0].streak, null); assert.ok(!JSON.stringify(summary).includes("Other private")); assert.ok(!JSON.stringify(summary.due_today).includes("Tomorrow"));
    assert.equal((await db.select().from(s.tasks).where(eq(s.tasks.userId, owner))).length, before);
    assert.equal((await db.select().from(s.habitLogs).where(eq(s.habitLogs.userId, owner))).length, 0); assert.equal((await db.select().from(s.guideSteps).where(eq(s.guideSteps.userId, owner))).length, 0);
    const nextZone = await readToday(db, owner, "Pacific/Auckland", 1, now); assert.equal(nextZone.date, "2026-12-31"); assert.equal(nextZone.due_today[0].title, "Tomorrow");
  } finally { try { for (const id of [owner, other]) { for (const table of [s.goalProgressEvents, s.goals, s.habitSchedules, s.habits, s.taskRecurrenceRules, s.tasks, s.areas]) await db.delete(table).where(eq(table.userId, id)); await db.delete(s.user).where(eq(s.user.id, id)); } } finally { await client.end(); } }
});
