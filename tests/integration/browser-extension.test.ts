import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { authorizeExtension, exchangeExtensionCode, authenticateExtension, revokeExtensionSession, readExtensionBootstrap, challengeFor } from "../../src/features/browser-extension/repository";
import { readAccountExport } from "../../src/features/data-export/repository";
test("extension: PKCE, one-time exchange, expiration, isolation, revocation and private exports", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), verifier = randomBytes(32).toString("base64url"), now = new Date("2026-12-22T12:00:00Z");
  const authorize = () => authorizeExtension(db, owner, { request: randomUUID(), challenge: challengeFor(verifier) }, now);
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: id === owner ? "Owner sentinel" : "Other sentinel", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.preferences).values([{ userId: owner, nickname: "Léo", theme: "dark" }, { userId: other, nickname: "Other private" }]);
    const grant = await authorize();
    await assert.rejects(exchangeExtensionCode(db, { code: grant.code, verifier: randomBytes(32).toString("base64url") }, now));
    const attempts = await Promise.allSettled([1, 2].map(() => exchangeExtensionCode(db, { code: grant.code, verifier }, now)));
    assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
    const issued = attempts.find(result => result.status === "fulfilled")! as PromiseFulfilledResult<{ token: string; expiresAt: string }>;
    const session = await authenticateExtension(db, `Bearer ${issued.value.token}`, now); assert.equal(session?.userId, owner);
    const rows = await db.select().from(s.extensionSessions).where(eq(s.extensionSessions.userId, owner)); assert.notEqual(rows[0].tokenHash, issued.value.token);
    const bootstrap = await readExtensionBootstrap(db, owner); assert.equal(bootstrap.profile.name, "Léo"); assert.equal(bootstrap.profile.theme, "dark"); assert.ok(!JSON.stringify(bootstrap).includes("Other private"));
    await revokeExtensionSession(db, other, session!.id); assert.ok(await authenticateExtension(db, `Bearer ${issued.value.token}`, now));
    assert.equal(await authenticateExtension(db, `Bearer ${issued.value.token}`, new Date(now.getTime() + 31 * 86400000)), null);
    await revokeExtensionSession(db, owner, session!.id); assert.equal(await authenticateExtension(db, `Bearer ${issued.value.token}`, now), null);
    const expiring = await authorize(); await assert.rejects(exchangeExtensionCode(db, { code: expiring.code, verifier }, new Date(now.getTime() + 121000)));
    for (let i = 0; i < 4; i++) await authorize(); await assert.rejects(authorize(), /aguardando/);
    const exported = JSON.stringify(await readAccountExport(db, owner)); assert.ok(!exported.includes("tokenHash") && !exported.includes("codeHash") && !exported.includes(expiring.code));
  } finally {
    try { for (const id of [owner, other]) { for (const table of [s.extensionSessions, s.extensionAuthorizations, s.preferences]) await db.delete(table).where(eq(table.userId, id)); await db.delete(s.user).where(eq(s.user.id, id)); } } finally { await client.end(); }
  }
});
