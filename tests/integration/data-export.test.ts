import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { readAccountExport } from "../../src/features/data-export/repository";

test("account export is private, consistent across tables, complete and excludes credentials", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["127.0.0.1", "localhost"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const pool = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 }), db = drizzle({ client: pool, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()], task = randomUUID(), entry = randomUUID(), account = randomUUID(), connection = randomUUID(), foreignConnection = randomUUID(); let seeded = false;
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: id, email: `${id}@example.com`, emailVerified: true }))); seeded = true;
    await db.insert(s.preferences).values(owners.map(userId => ({ userId })));
    await db.insert(s.account).values({ id: randomUUID(), userId: owners[0], accountId: "test", providerId: "google", accessToken: "auth-credential-marker", password: "password-marker" });
    await db.insert(s.tasks).values([{ id: task, userId: owners[0], title: "Before", archivedAt: new Date() }, { id: randomUUID(), userId: owners[1], title: "foreign-content-marker" }]);
    await db.insert(s.journalEntries).values({ id: entry, userId: owners[0], date: "2026-12-06", title: "Título", body: "Before" });
    await db.insert(s.financeAccounts).values({ id: account, userId: owners[0], name: "Conta", kind: "checking", openingDate: "2026-12-01", openingBalanceMinor: "123456789012345678" });
    await db.insert(s.googleConnections).values([{ id: connection, userId: owners[0], scopes: [], accessToken: "google-credential-marker" }, { id: foreignConnection, userId: owners[1], scopes: [] }]);
    await db.insert(s.googleCalendarSelections).values([{ connectionId: connection, calendarKey: "own", calendarId: "own-calendar", title: "Own" }, { connectionId: foreignConnection, calendarKey: "foreign", calendarId: "foreign-calendar-marker", title: "Foreign" }]);
    await db.insert(s.icloudConnections).values({ id: randomUUID(), userId: owners[0], credentials: "icloud-credential-marker" });
    let changed: Promise<unknown> | undefined;
    const reader = drizzle({ client: pool, schema: s, mode: "default", logger: { logQuery(query: string) {
      if (!changed && query.includes('from `tasks`')) changed = db.update(s.tasks).set({ title: "After" }).where(eq(s.tasks.id, task)).then(() => db.update(s.journalEntries).set({ body: "After" }).where(eq(s.journalEntries.id, entry)));
    } } });
    const result = await readAccountExport(reader, owners[0]); await changed;
    assert.equal(result.profile.id, owners[0]); assert.equal(result.datasets.tasks.length, 1); assert.equal(result.datasets.tasks[0].title, "Before"); assert.equal(result.datasets.journal[0].body, "Before");
    assert.equal(result.datasets.financeAccounts[0].openingBalanceMinor, "123456789012345678"); assert.equal(result.datasets.googleCalendarSelections[0].calendarId, "own-calendar");
    const serialized = JSON.stringify(result);
    for (const marker of ["auth-credential-marker", "password-marker", "google-credential-marker", "icloud-credential-marker", "foreign-content-marker", "foreign-calendar-marker"]) assert.equal(serialized.includes(marker), false);
    assert.equal(result.counts.tasks, result.datasets.tasks.length); assert.ok(result.datasets.tasks[0].archivedAt);
    assert.equal((await db.select().from(s.tasks).where(eq(s.tasks.id, task)))[0].title, "After");
    await assert.rejects(readAccountExport(db, randomUUID()));
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.journalEntries, s.tasks, s.financeAccounts]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await pool.end(); }
  }
});
