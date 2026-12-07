import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { defaultHomeLayout, normalizeHomeLayout } from "../../src/features/home/domain";
import { readHomeData, saveHomeLayout } from "../../src/features/home/repository";
import { readAccountExport } from "../../src/features/data-export/repository";

test("Home layout: account isolation, concurrent changes, preserved preferences, skipped reads and export", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 });
  const queries: string[] = [], db = drizzle({ client, schema: s, mode: "default", logger: { logQuery(query) { queries.push(query); } } });
  const owners = [randomUUID(), randomUUID()]; let seeded = false;
  const hidden = { ...defaultHomeLayout(), widgets: defaultHomeLayout().widgets.map(widget => ({ ...widget, visible: false })) };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Home", email: id + "@example.com", emailVerified: true }))); seeded = true;
    await db.insert(s.preferences).values(owners.map(userId => ({ userId, nickname: "Léo", timezone: "Asia/Tokyo", mobileFavorites: ["/finance", "/daily"] })));
    const results = await Promise.allSettled([saveHomeLayout(db, owners[0], { layout: hidden, expectedVersion: 1 }), saveHomeLayout(db, owners[0], { layout: defaultHomeLayout(), expectedVersion: 1 })]);
    assert.equal(results.filter(result => result.status === "fulfilled").length, 1);
    const [own] = await db.select().from(s.preferences).where(eq(s.preferences.userId, owners[0]));
    assert.equal(own.version, 2); assert.equal(own.nickname, "Léo"); assert.equal(own.timezone, "Asia/Tokyo"); assert.deepEqual(own.mobileFavorites, ["/finance", "/daily"]);
    const [other] = await db.select().from(s.preferences).where(eq(s.preferences.userId, owners[1])); assert.equal(other.homeLayout, null); assert.equal(other.version, 1);
    await assert.rejects(saveHomeLayout(db, randomUUID(), { layout: hidden, expectedVersion: 1 }));
    await saveHomeLayout(db, owners[0], { layout: hidden, expectedVersion: 2 });
    queries.length = 0;
    const empty = await readHomeData(db, owners[0], "2026-12-06", "Asia/Tokyo", hidden);
    assert.equal(queries.length, 0); assert.equal(empty.tasks.length, 0); assert.equal(empty.activeDays.length, 0); assert.equal(empty.files.length, 0);
    const habitsOnly = { ...hidden, widgets: hidden.widgets.map(widget => widget.id === "habits" ? { ...widget, visible: true } : widget) };
    queries.length = 0;
    await readHomeData(db, owners[0], "2026-12-06", "Asia/Tokyo", habitsOnly);
    assert.ok(queries.length > 0); assert.ok(queries.every(query => !/FROM .*(tasks|drive_shortcuts|personal_values|study_sessions|daily_plans)/i.test(query)));
    const exported = await readAccountExport(db, owners[0]);
    assert.deepEqual(exported.datasets.preferences[0].homeLayout, hidden);
    await saveHomeLayout(db, owners[0], { layout: defaultHomeLayout(), expectedVersion: 3 });
    const [restored] = await db.select().from(s.preferences).where(eq(s.preferences.userId, owners[0]));
    assert.deepEqual(normalizeHomeLayout(restored.homeLayout), defaultHomeLayout());
  } finally {
    try { for (const userId of seeded ? owners : []) await db.delete(s.user).where(eq(s.user.id, userId)); } finally { await client.end(); }
  }
});
