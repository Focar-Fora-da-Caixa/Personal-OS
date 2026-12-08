import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { createHabit, recordHabit, listHabitDays } from "../../src/features/daily/repository";
import { readHabitCalendar } from "../../src/features/habits/repository";
import { habitCalendarDay } from "../../src/features/habits/calendar";
import { changeHabitSchedule } from "../../src/features/routines/repository";

test("check habits: ownership, 0/1 enforcement, version conflicts and historical rule preservation", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), stranger = randomUUID(), area = randomUUID(), today = "2026-12-05", tomorrow = "2026-12-06";
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, stranger].map(id => ({ id, name: "Check", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.areas).values({ id: area, userId: owner, name: "Saúde", code: "health", sortOrder: 0 });
    const id = await createHabit(db, owner, "America/Sao_Paulo", today, { areaId: area, name: "Meditar", frequency: "daily", weekdays: [], target: "1", unit: "vez", recordingMode: "check" });
    const log = { id, date: today, quantity: "1", expectedVersion: 0 };
    await assert.rejects(recordHabit(db, stranger, today, log));
    await assert.rejects(recordHabit(db, owner, today, { ...log, quantity: "2" }), /marcar/);
    await assert.rejects(recordHabit(db, owner, today, { ...log, date: tomorrow }), /somente hoje/);
    await recordHabit(db, owner, today, log);
    await assert.rejects(recordHabit(db, owner, today, log));
    await recordHabit(db, owner, today, { ...log, quantity: "0", expectedVersion: 1 });
    await recordHabit(db, owner, today, { ...log, expectedVersion: 2 });
    await changeHabitSchedule(db, owner, "America/Sao_Paulo", today, { id, expectedVersion: 1, effectiveFrom: tomorrow, frequency: "daily", weekdays: [], recordingMode: "count", target: "8", unit: "copos" });
    await recordHabit(db, owner, tomorrow, { ...log, date: tomorrow, quantity: "2.5" });
    const old = (await listHabitDays(db, owner, today))[0], next = (await listHabitDays(db, owner, tomorrow))[0];
    assert.equal(old.schedule.recordingMode, "check"); assert.equal(old.log?.quantity, "1.000000");
    assert.equal(next.schedule.recordingMode, "count"); assert.equal(next.log?.quantity, "2.500000");
    assert.equal((await listHabitDays(db, stranger, today)).length, 0);
    assert.equal(await readHabitCalendar(db, stranger, id, today, 1), undefined);
    const calendar = (await readHabitCalendar(db, owner, id, tomorrow, 1))!;
    assert.equal(calendar.logs.length, 2);
    assert.equal(habitCalendarDay(calendar, today, tomorrow).schedule?.recordingMode, "check");
    assert.equal(habitCalendarDay(calendar, tomorrow, tomorrow).state, "partial");
    const weekly = await createHabit(db, owner, "America/Sao_Paulo", "2026-11-30", { areaId: area, name: "Treinar", frequency: "weekly", weekdays: [], target: "3", unit: "vez", recordingMode: "check" });
    for (const date of ["2026-11-30", "2026-12-01"]) await recordHabit(db, owner, tomorrow, { id: weekly, date, quantity: "1", expectedVersion: 0 });
    const grouped = (await readHabitCalendar(db, owner, weekly, "2026-12-01", 1))!;
    assert.equal(habitCalendarDay(grouped, "2026-12-01", tomorrow).period?.total, "2");
    assert.equal(habitCalendarDay(grouped, "2026-12-01", tomorrow).state, "recorded");
    await db.update(s.habits).set({ archivedAt: new Date() }).where(eq(s.habits.id, id));
    const archived = (await readHabitCalendar(db, owner, id, today, 1))!;
    assert.equal(habitCalendarDay(archived, today, tomorrow).editable, false);
    assert.equal(archived.logs.length, 2);

  } finally {
    for (const table of [s.habitLogs, s.habitSchedules, s.habits, s.areas]) await db.delete(table).where(eq(table.userId, owner));
    for (const id of [owner, stranger]) await db.delete(s.user).where(eq(s.user.id, id));
    await client.end();
  }
});
