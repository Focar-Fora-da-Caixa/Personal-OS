import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { syncBatch } from "../../src/features/sync/recurrences";
import { readConnections } from "../../src/features/sync/status";

test("scheduled sync materializes recurrences once and ignores old connection observations", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema: s, mode: "default" });
  const owner = `zz-sync-${randomUUID().slice(0, 24)}`;
  const now = new Date("2026-12-31T12:00:00Z");
  const config = { BETTER_AUTH_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "x".repeat(32), GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test" };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values({ id: owner, name: "Sync test", email: `${owner}@example.com`, emailVerified: true });
    await db.insert(s.taskRecurrenceRules).values({ id: randomUUID(), userId: owner, title: "Scheduled test", frequency: "daily", weekdays: [], startsOn: "2026-12-31", nextGenerationOn: "2026-12-31", timezone: "America/Sao_Paulo" });
    await db.insert(s.syncObservations).values({ userId: owner, source: "google", connectionVersion: 1, status: "error", checkedAt: now });
    assert.ok((await readConnections(db, owner)).every(connection => connection.observation === null));
    await syncBatch(db, config, "zz-sync-", now);
    const first = await db.select().from(s.tasks).where(eq(s.tasks.userId, owner));
    assert.equal(first.length, 30);
    await syncBatch(db, config, "zz-sync-", now);
    const second = await db.select().from(s.tasks).where(eq(s.tasks.userId, owner));
    assert.equal(second.length, first.length);
    assert.ok(second.every(task => task.status === "todo" && first.some(original => original.id === task.id)));
  } finally {
    try {
      await db.delete(s.taskEvents).where(eq(s.taskEvents.userId, owner));
      await db.delete(s.tasks).where(eq(s.tasks.userId, owner));
      await db.delete(s.taskRecurrenceRules).where(eq(s.taskRecurrenceRules.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    } finally { await client.end(); }
  }
});
