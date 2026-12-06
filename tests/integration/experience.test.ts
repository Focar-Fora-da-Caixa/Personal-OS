import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { updateExperience } from "../../src/features/experience/repository";

test("experience: private preferences, concurrent edits and existing settings preserved", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owners = [randomUUID(), randomUUID()];
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Experience", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.preferences).values(owners.map(userId => ({ userId, theme: "dark" as const, timezone: "Asia/Tokyo" })));
    const results = await Promise.allSettled(["Léo", "Leo"].map(nickname => updateExperience(db, owners[0], "nickname", { nickname, expectedVersion: 1 })));
    assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
    await assert.rejects(updateExperience(db, owners[0], "favorites", { favorites: ["/finance"], expectedVersion: 1 }), /outra aba/);
    await assert.rejects(updateExperience(db, owners[0], "favorites", { favorites: ["https://evil.example"], expectedVersion: 2 }));
    await updateExperience(db, owners[0], "favorites", { favorites: ["/finance", "/goals"], expectedVersion: 2 });
    const rows = await db.select().from(s.preferences);
    const a = rows.find(r => r.userId === owners[0])!, b = rows.find(r => r.userId === owners[1])!;
    assert.ok(a.nickname); assert.deepEqual(a.mobileFavorites, ["/finance", "/goals"]); assert.equal(a.version, 3);
    assert.equal(a.theme, "dark"); assert.equal(a.timezone, "Asia/Tokyo"); assert.equal(b.nickname, null); assert.equal(b.mobileFavorites, null); assert.equal(b.version, 1);
  } finally {
    for (const id of owners) await db.delete(s.user).where(eq(s.user.id, id));
    await client.end();
  }
});
