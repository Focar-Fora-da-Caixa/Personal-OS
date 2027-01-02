import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { registerReminderDevice, revokeReminderDevice, listReminderDevices } from "../../src/features/reminders/repository";
import { deliverReminders } from "../../src/features/reminders/job";
import { readAccountExport } from "../../src/features/data-export/repository";
import type { ReminderMessage } from "../../src/features/reminders/domain";

test("reminders: owner-bound devices, encrypted subscriptions, concurrent deduplication and expired subscription cleanup", async () => {
  const url = new URL(process.env.DATABASE_URL ?? "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), now = new Date("2027-01-04T10:10:00Z");
  const config = { BETTER_AUTH_URL: "http://localhost:3000", BETTER_AUTH_SECRET: "x".repeat(32), GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test" };
  const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
  const subscription = { endpoint, keys: { p256dh: "a".repeat(87), auth: "b".repeat(22) } };
  const input = { accountId: owner, label: "Synthetic device", subscription, categories: { guide: true, tasks: false, habits: false } };
  const sent: ReminderMessage[] = [];
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: "Reminder test", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.preferences).values([owner, other].map(userId => ({ userId, nickname: "Test" })));
    const id = await registerReminderDevice(db, config.BETTER_AUTH_SECRET, owner, input);
    assert.equal(await registerReminderDevice(db, config.BETTER_AUTH_SECRET, owner, input), id);
    await assert.rejects(registerReminderDevice(db, config.BETTER_AUTH_SECRET, other, { ...input, accountId: other }));
    await assert.rejects(registerReminderDevice(db, config.BETTER_AUTH_SECRET, other, input));
    await revokeReminderDevice(db, other, id);
    const own = await listReminderDevices(db, owner); assert.equal(own.length, 1);
    const [raw] = await db.select().from(s.reminderDevices).where(eq(s.reminderDevices.id, id));
    assert.ok(!raw.subscription.includes(endpoint));
    assert.ok(!JSON.stringify(await readAccountExport(db, owner)).includes(endpoint));
    await Promise.all([1, 2].map(() => deliverReminders(db, config, owner, now, async (sub, message) => { assert.equal(sub.endpoint, endpoint); sent.push(message); })));
    assert.equal(sent.length, 1);
    await deliverReminders(db, config, other, now, async () => { assert.fail("Other account received reminder"); });
    const next = new Date("2027-01-05T10:10:00Z");
    await deliverReminders(db, config, owner, next, async () => { throw { statusCode: 410 }; });
    assert.equal((await listReminderDevices(db, owner)).length, 0);
  } finally {
    try { for (const id of [owner, other]) { await db.delete(s.reminderDevices).where(eq(s.reminderDevices.userId, id)); await db.delete(s.preferences).where(eq(s.preferences.userId, id)); await db.delete(s.user).where(eq(s.user.id, id)); } } finally { await client.end(); }
  }
});
