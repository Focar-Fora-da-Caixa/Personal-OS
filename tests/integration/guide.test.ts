import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { readGuide, preparePeriod, decideGuide, saveGuideSettings } from "../../src/features/guide/repository";
import { guideDefaults, prepareInput } from "../../src/features/guide/domain";
import { savePlan, readPlan } from "../../src/features/daily/repository";
import { saveReview } from "../../src/features/reviews/repository";
import { readAccountExport } from "../../src/features/data-export/repository";
import { listRemovableRecords, removeRecord } from "../../src/features/removal/repository";
test("guide: explicit atomic planning, isolation, concurrency, snooze/resume, closure, export and removal", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), other = randomUUID(), task = randomUUID(), foreignTask = randomUUID();
  const date = "2026-12-14", timezone = "America/Sao_Paulo", now = new Date("2026-12-14T12:00:00Z");
  const summary = () => readGuide(db, owner, timezone, 1, now);
  const input = (patch: Record<string, unknown> = {}) => prepareInput.parse({ kind: "day", startsOn: date, expectedVersion: 0, planVersion: 0, notes: "Um foco", priorities: [task, "", "", ""], rest: false, agendaReviewed: "yes", tasksReviewed: "yes", ...patch });
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, other].map(id => ({ id, name: "Guide test", email: id + "@example.com", emailVerified: true })));
    await db.insert(s.tasks).values([{ id: task, userId: owner, title: "Prioridade", status: "todo", scheduledDate: date }, { id: foreignTask, userId: other, title: "Private sentinel", status: "todo", scheduledDate: date }]);
    await savePlan(db, owner, timezone, { date, expectedVersion: 0, notes: "Legado", main: task, secondary1: "", secondary2: "", secondary3: "" });
    assert.equal((await summary()).stages[1].state, "warning");
    await assert.rejects(preparePeriod(db, other, timezone, 1, date, input()));
    await preparePeriod(db, owner, timezone, 1, date, input({ planVersion: 1 }));
    assert.equal((await summary()).stages[1].state, "success");
    const attempts = await Promise.allSettled(["Foco A", "Foco B"].map(notes => preparePeriod(db, owner, timezone, 1, date, input({ notes, expectedVersion: 1, planVersion: 2 }))));
    assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
    assert.equal((await readPlan(db, owner, date)).plan!.version, 3);
    await assert.rejects(preparePeriod(db, owner, timezone, 1, date, input({ expectedVersion: 2, planVersion: 3, priorities: [foreignTask] })), /tarefas deste dia/);
    assert.equal((await readPlan(db, owner, date)).plan!.version, 3);
    assert.equal((await db.select().from(s.guideSteps).where(eq(s.guideSteps.userId, owner)))[0].version, 2);
    await decideGuide(db, owner, timezone, 1, { kind: "week", startsOn: date, expectedVersion: 0, operation: "snooze", minutes: 30 }, now);
    assert.equal((await summary()).next?.kind, "execution");
    await decideGuide(db, owner, timezone, 1, { kind: "week", startsOn: date, expectedVersion: 1, operation: "skip" }, now);
    assert.equal((await summary()).stages[0].state, "neutral");
    await decideGuide(db, owner, timezone, 1, { kind: "week", startsOn: date, expectedVersion: 2, operation: "resume" }, now);
    await assert.rejects(decideGuide(db, owner, timezone, 1, { kind: "week", startsOn: date, expectedVersion: 0, operation: "skip" }, now), /mudou/);
    await preparePeriod(db, owner, timezone, 1, date, input({ kind: "week", expectedVersion: 3, priorities: [task], notes: "Minha direção semanal" }));
    assert.equal((await summary()).stages[0].state, "success");
    await assert.rejects(preparePeriod(db, owner, timezone, 1, date, input({ startsOn: "2027-01-01", priorities: [] })), /hoje ou amanhã/);
    await assert.rejects(preparePeriod(db, owner, timezone, 1, date, input({ kind: "week", startsOn: "2026-11-30", priorities: [] })), /semana atual/);
    await saveReview(db, owner, date, timezone, 1, { id: "", type: "daily", startsOn: date, endsOn: date, expectedVersion: 0, operation: "complete", wins: "Avancei", nextSteps: "Continuar amanhã", challenges: "", lessons: "" });
    assert.equal((await summary()).next?.title, "Preparar amanhã");
    await preparePeriod(db, owner, timezone, 1, date, input({ startsOn: "2026-12-15", notes: "", priorities: [], rest: true }));
    assert.equal((await summary()).next, null);
    assert.equal((await db.select().from(s.tasks).where(eq(s.tasks.id, task)))[0].status, "todo");
    assert.equal((await db.select().from(s.habitLogs).where(eq(s.habitLogs.userId, owner))).length, 0);
    await saveGuideSettings(db, owner, { ...guideDefaults(1), expectedVersion: 0, enabled: false });
    assert.equal((await summary()).enabled, false); assert.equal((await summary()).stages.length, 0);
    const exported = JSON.stringify(await readAccountExport(db, owner)); assert.ok(exported.includes("guideSteps")); assert.ok(exported.includes("Minha direção semanal")); assert.ok(!exported.includes("Private sentinel"));
    const checkpoint = (await db.select().from(s.guideSteps).where(eq(s.guideSteps.userId, owner))).find(row => row.kind === "day" && row.startsOn === date)!;
    const removable = (await listRemovableRecords(db, owner, "guide-step", 1, checkpoint.id)).items[0];
    await assert.rejects(removeRecord(db, other, { kind: "guide-step", id: checkpoint.id, token: removable.token, confirm: "yes" }));
    await removeRecord(db, owner, { kind: "guide-step", id: checkpoint.id, token: removable.token, confirm: "yes" });
    assert.ok((await readPlan(db, owner, date)).plan); assert.equal((await db.select().from(s.tasks).where(eq(s.tasks.id, task))).length, 1);
  } finally {
    try { for (const id of [owner, other]) {
      for (const table of [s.guideSteps, s.guidePreferences, s.reviewEvents, s.reviews, s.dailyPriorities, s.weeklyPriorities, s.dailyPlans, s.weeklyPlans, s.taskEvents, s.tasks]) await db.delete(table).where(eq(table.userId, id));
      await db.delete(s.user).where(eq(s.user.id, id));
    }
    } finally { await client.end(); }
  }
});
