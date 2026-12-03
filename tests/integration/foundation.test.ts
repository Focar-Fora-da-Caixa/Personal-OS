import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import * as schema from "../../src/lib/db/schema";
import { ensureUserDefaults } from "../../src/features/settings/bootstrap";
import { listUserAreas } from "../../src/features/settings/repository";

test("MariaDB: seed idempotente, isolamento e edição concorrente", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"), "Execute somente em banco local com sufixo _test.");
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema, mode: "default" });
  const ownerA = randomUUID(); const ownerB = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([
      { id: ownerA, name: "Usuário de teste A", email: `${ownerA}@example.com`, emailVerified: true },
      { id: ownerB, name: "Usuário de teste B", email: `${ownerB}@example.com`, emailVerified: true },
    ]);
    await ensureUserDefaults(db, ownerA); await ensureUserDefaults(db, ownerB);
    const first = await listUserAreas(db, ownerA);
    await db.update(schema.areas).set({ name: "Área personalizada no teste" }).where(and(eq(schema.areas.userId, ownerA), eq(schema.areas.id, first[0].id)));
    await ensureUserDefaults(db, ownerA);
    const repeated = await listUserAreas(db, ownerA);
    assert.equal(repeated.length, 8);
    assert.equal(repeated[0].id, first[0].id);
    assert.equal(repeated[0].name, "Área personalizada no teste");
    assert.ok(repeated.every((area) => area.userId === ownerA));
    const other = await listUserAreas(db, ownerB);
    assert.equal(other.length, 8);
    assert.equal(other.some((area) => area.id === first[0].id), false);
    const values = await db.select().from(schema.personalValues).where(eq(schema.personalValues.userId, ownerA));
    assert.equal(values.length, 5);
    const [firstWrite] = await db.update(schema.preferences).set({ theme: "dark", version: sql`${schema.preferences.version} + 1` }).where(and(eq(schema.preferences.userId, ownerA), eq(schema.preferences.version, 1)));
    const [staleWrite] = await db.update(schema.preferences).set({ theme: "light" }).where(and(eq(schema.preferences.userId, ownerA), eq(schema.preferences.version, 1)));
    assert.equal(firstWrite.affectedRows, 1);
    assert.equal(staleWrite.affectedRows, 0);
    // FK rejects orphaned personal data even outside the application services.
    await assert.rejects(db.insert(schema.areas).values({ id: randomUUID(), userId: randomUUID(), code: "invalid", name: "Orphan", sortOrder: 0 }));
  } finally {
    for (const userId of [ownerA, ownerB]) {
      await db.delete(schema.personalValues).where(eq(schema.personalValues.userId, userId));
      await db.delete(schema.areas).where(eq(schema.areas.userId, userId));
      await db.delete(schema.user).where(eq(schema.user.id, userId));
    }
    await client.end();
  }
});
