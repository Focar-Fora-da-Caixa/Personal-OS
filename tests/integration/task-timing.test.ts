import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { createRecurrence, materializeRecurrences } from "../../src/features/routines/repository";
import { todayIn, shiftDate } from "../../src/features/daily/domain";
import { captureTask, updateTask } from "../../src/features/daily/repository";
import { readTaskAgenda } from "../../src/features/calendar/task-repository";
import { calendarDayWindow } from "../../src/features/calendar/domain";
import { readAccountExport } from "../../src/features/data-export/repository";

test("task timing: legacy writes, ownership, versioning, date removal, night blocks, archive and export", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(); let id = "";
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: "Task timing", email: id + "@example.com", emailVerified: true })));
    await db.insert(s.preferences).values({ userId: owner, timezone: "America/Sao_Paulo" });
    id = await captureTask(db, owner, { title: "Tarefa com bloco", scheduledDate: "2026-12-07" });
    const input = { id, expectedVersion: 1, title: "Tarefa com bloco", description: "", scheduledDate: "2026-12-07", status: "todo" as const, archive: "no" as const };
    await updateTask(db, owner, { ...input, scheduledTime: "23:30", durationMinutes: 90 });
    await assert.rejects(updateTask(db, other, { ...input, expectedVersion: 2, scheduledTime: "09:00", durationMinutes: 30 }));
    await assert.rejects(updateTask(db, owner, { ...input, scheduledTime: "10:00", durationMinutes: 30 }));
    await updateTask(db, owner, { ...input, expectedVersion: 2, status: "done" });
    let [row] = await db.select().from(s.tasks).where(eq(s.tasks.id, id)); assert.equal(row.scheduledTime, "23:30"); assert.equal(row.durationMinutes, 90);
    let agenda = await readTaskAgenda(db, owner, calendarDayWindow("2026-12-08", "America/Sao_Paulo")); assert.equal(agenda.events.length, 1); assert.equal(agenda.events[0].task?.status, "done");
    assert.equal((await readTaskAgenda(db, other, calendarDayWindow("2026-12-08", "America/Sao_Paulo"))).events.length, 0);
    await updateTask(db, owner, { ...input, expectedVersion: 3, scheduledDate: null });
    [row] = await db.select().from(s.tasks).where(eq(s.tasks.id, id)); assert.equal(row.scheduledTime, null); assert.equal(row.durationMinutes, 90);
    await assert.rejects(updateTask(db, owner, { ...input, expectedVersion: 4, scheduledDate: null, scheduledTime: "10:00", durationMinutes: 30 }));
    await updateTask(db, owner, { ...input, expectedVersion: 4, scheduledTime: "09:00", durationMinutes: 45 });
    const exported = await readAccountExport(db, owner); assert.ok(JSON.stringify(exported).includes('"scheduledTime":"09:00"')); assert.ok(JSON.stringify(exported).includes('"durationMinutes":45'));
    await updateTask(db, owner, { ...input, expectedVersion: 5, archive: "yes" });
    agenda = await readTaskAgenda(db, owner, calendarDayWindow("2026-12-07", "America/Sao_Paulo")); assert.equal(agenda.events.length, 0);
    const [events] = await db.select().from(s.taskEvents).where(eq(s.taskEvents.taskId, id)); assert.ok(events);
    const today = todayIn("America/Sao_Paulo"), tomorrow = shiftDate(today, 1);
    await createRecurrence(db, owner, "America/Sao_Paulo", 1, { title: "Ocorrência com horário próprio", description: "", areaId: null, projectId: null, frequency: "daily", interval: 1, weekdays: [], monthDay: 1, startsOn: today, endsOn: tomorrow });
    await materializeRecurrences(db, owner);
    const occurrences = (await db.select().from(s.tasks).where(eq(s.tasks.userId, owner))).filter(task => task.recurrenceRuleId).sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!));
    assert.equal(occurrences.length, 2);
    await updateTask(db, owner, { ...input, id: occurrences[0].id, expectedVersion: 1, scheduledDate: today, scheduledTime: "09:00", durationMinutes: 30 });
    await materializeRecurrences(db, owner);
    const generated = (await db.select().from(s.tasks).where(eq(s.tasks.userId, owner))).filter(task => task.recurrenceRuleId);
    assert.equal(generated.length, 2); assert.equal(generated.find(task => task.id === occurrences[0].id)?.scheduledTime, "09:00"); assert.equal(generated.find(task => task.id === occurrences[1].id)?.scheduledTime, null);

  } finally {
    await db.delete(s.taskEvents).where(eq(s.taskEvents.userId, owner)); await db.delete(s.tasks).where(eq(s.tasks.userId, owner)); await db.delete(s.taskRecurrenceRules).where(eq(s.taskRecurrenceRules.userId, owner));
    for (const userId of [owner, other]) await db.delete(s.user).where(eq(s.user.id, userId)); await client.end();
  }
});
