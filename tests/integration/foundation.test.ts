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
import { captureTask, createHabit, habitHistory, listHabitDays, listTasks, readPlan, recordHabit, savePlan, updateTask } from "../../src/features/daily/repository";
import { planningOptions, readWeek, saveGoal, saveProject, saveTaskLinks, saveWeek } from "../../src/features/planning/repository";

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

test("uso diário: captura → amanhã → prioridade → conclusão única; hábitos e isolamento", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema, mode: "default" });
  const ownerA = randomUUID(); const ownerB = randomUUID();
  const date = "2026-12-03"; const tomorrow = "2026-12-04";
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([ownerA, ownerB].map(id => ({ id, name: "Teste diário", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, ownerA); await ensureUserDefaults(db, ownerB);
    const taskId = await captureTask(db, ownerA, { title: "Captura de teste", scheduledDate: null });
    const edit = { id: taskId, expectedVersion: 1, title: "Captura de teste", description: "", scheduledDate: tomorrow, status: "todo" as const, archive: "no" as const };
    await assert.rejects(updateTask(db, ownerB, edit));
    await updateTask(db, ownerA, edit);
    assert.equal((await listTasks(db, ownerA)).length, 1);
    assert.equal((await listTasks(db, ownerB)).length, 0);
    const plan = { date: tomorrow, expectedVersion: 0, notes: "Um foco", main: taskId, secondary1: "", secondary2: "", secondary3: "" };
    await savePlan(db, ownerA, "America/Sao_Paulo", plan);
    assert.equal((await readPlan(db, ownerA, tomorrow)).priorities[0].taskId, taskId);
    await assert.rejects(savePlan(db, ownerA, "America/Sao_Paulo", plan));
    await assert.rejects(savePlan(db, ownerB, "America/Sao_Paulo", plan));
    await assert.rejects(savePlan(db, ownerA, "America/Sao_Paulo", { ...plan, expectedVersion: 1, secondary1: taskId }));
    await updateTask(db, ownerA, { ...edit, expectedVersion: 2, status: "done" });
    const completed = (await listTasks(db, ownerA))[0];
    assert.equal(completed.status, "done"); assert.ok(completed.completedAt);
    await assert.rejects(updateTask(db, ownerA, { ...edit, expectedVersion: 2, status: "done" }));
    assert.equal((await listTasks(db, ownerA)).length, 1);
    // Reopening and rescheduling preserves the ID and removes the old day's priority.
    await updateTask(db, ownerA, { ...edit, expectedVersion: 3, scheduledDate: date });
    const reopened = (await listTasks(db, ownerA))[0];
    assert.equal(reopened.id, taskId); assert.equal(reopened.completedAt, null);
    assert.equal((await readPlan(db, ownerA, tomorrow)).priorities.length, 0);
    const [area] = await listUserAreas(db, ownerA);
    const [otherArea] = await listUserAreas(db, ownerB);
    const habitInput = { name: "Água de teste", areaId: area.id, frequency: "daily" as const, weekdays: [], target: "8", unit: "copos" };
    await assert.rejects(createHabit(db, ownerA, "America/Sao_Paulo", date, { ...habitInput, areaId: otherArea.id }));
    const habitId = await createHabit(db, ownerA, "America/Sao_Paulo", date, habitInput);
    await recordHabit(db, ownerA, date, { id: habitId, date, quantity: "2.5", expectedVersion: 0 });
    const [partial] = await listHabitDays(db, ownerA, date);
    assert.equal(partial.log?.state, "partial"); assert.equal(Number(partial.log?.quantity), 2.5);
    await recordHabit(db, ownerA, date, { id: habitId, date, quantity: "8", expectedVersion: 1 });
    assert.equal((await listHabitDays(db, ownerA, date))[0].log?.state, "completed");
    await assert.rejects(recordHabit(db, ownerA, date, { id: habitId, date, quantity: "9", expectedVersion: 1 }));
    await assert.rejects(recordHabit(db, ownerA, date, { id: habitId, date: tomorrow, quantity: "8", expectedVersion: 0 }));
    await assert.rejects(recordHabit(db, ownerB, date, { id: habitId, date, quantity: "8", expectedVersion: 0 }));
    assert.equal((await habitHistory(db, ownerA, date)).length, 1);
    assert.equal((await habitHistory(db, ownerB, date)).length, 0);
    const [schedule] = await db.select().from(schema.habitSchedules).where(eq(schema.habitSchedules.habitId, habitId));
    await assert.rejects(db.insert(schema.habitLogs).values({ id: randomUUID(), userId: ownerB, habitId, scheduleId: schedule.id, date, quantity: "1", state: "partial" }));
    await assert.rejects(db.insert(schema.dailyPriorities).values({ userId: ownerB, planId: (await readPlan(db, ownerA, tomorrow)).plan!.id, taskId, slot: 0 }));
  } finally {
    for (const userId of [ownerA, ownerB]) {
      for (const table of [schema.habitLogs, schema.habitSchedules, schema.habits, schema.dailyPriorities, schema.dailyPlans, schema.taskEvents, schema.tasks, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(schema.user).where(eq(schema.user.id, userId));
    }
    await client.end();
  }
});

test("planejamento: relações isoladas, progresso compartilhado e semana sem cópias", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(); const b = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Teste de planejamento", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, a); await ensureUserDefaults(db, b);
    const [area, secondArea] = await listUserAreas(db, a); const [foreignArea] = await listUserAreas(db, b);
    const goal = { id: "", expectedVersion: 0, title: "Meta teste", description: "", areaId: area.id, horizonMonths: 24, dueDate: "2028-12-03", status: "active" as const, manualProgress: 20, archive: "no" as const };
    const goalId = await saveGoal(db, a, goal);
    await assert.rejects(saveGoal(db, b, { ...goal, areaId: area.id }));
    const project = { id: "", expectedVersion: 0, title: "Projeto teste", description: "", areaId: area.id, startDate: null, dueDate: null, status: "in_progress" as const, archive: "no" as const, goalIds: [goalId] };
    const projectId = await saveProject(db, a, project);
    await assert.rejects(saveProject(db, b, { ...project, areaId: foreignArea.id }));
    const taskId = await captureTask(db, a, { title: "Tarefa do projeto", scheduledDate: "2026-12-03", projectId });
    assert.equal((await listTasks(db, a))[0].areaId, area.id);
    await saveTaskLinks(db, a, { id: taskId, expectedVersion: 1, areaId: secondArea.id, projectId, goalIds: [goalId] });
    assert.equal((await listTasks(db, a))[0].areaId, secondArea.id);
    await assert.rejects(saveTaskLinks(db, b, { id: taskId, expectedVersion: 2, areaId: foreignArea.id, projectId: null, goalIds: [] }));
    const week = { startsOn: "2026-11-30", expectedVersion: 0, notes: "Foco", first: taskId, second: null, third: null };
    await saveWeek(db, a, 1, week);
    const saved = await readWeek(db, a, "2026-12-03", 0);
    assert.equal(saved.startsOn, "2026-11-30"); assert.equal(saved.priorities[0].taskId, taskId);
    await assert.rejects(saveWeek(db, a, 1, week));
    await assert.rejects(saveWeek(db, a, 0, { ...week, startsOn: "2026-12-06", first: null }));
    await assert.rejects(saveWeek(db, b, 1, week));
    const edit = { id: taskId, expectedVersion: 2, title: "Tarefa do projeto", description: "", scheduledDate: "2026-12-04", status: "done" as const, archive: "no" as const };
    await updateTask(db, a, edit);
    assert.equal((await readWeek(db, a, "2026-12-04", 1)).priorities.length, 1);
    assert.equal((await listTasks(db, a)).filter(task => task.projectId === projectId && task.status === "done").length, 1);
    assert.equal((await planningOptions(db, a)).goals[0].manualProgress, 20);
    await updateTask(db, a, { ...edit, expectedVersion: 3, scheduledDate: "2026-12-10" });
    assert.equal((await readWeek(db, a, "2026-12-03", 1)).priorities.length, 0);
    await saveGoal(db, a, { ...goal, id: goalId, expectedVersion: 1, archive: "yes" });
    await saveTaskLinks(db, a, { id: taskId, expectedVersion: 4, areaId: secondArea.id, projectId, goalIds: [] });
    assert.equal((await db.select().from(schema.taskGoals).where(eq(schema.taskGoals.taskId, taskId))).length, 1);
    await assert.rejects(db.insert(schema.taskGoals).values({ userId: b, taskId, goalId }));
    await assert.rejects(db.insert(schema.projects).values({ id: randomUUID(), userId: b, areaId: area.id, title: "Relação proibida" }));
  } finally {
    for (const userId of [a, b]) {
      for (const table of [schema.weeklyPriorities, schema.weeklyPlans, schema.taskGoals, schema.projectGoals, schema.taskEvents, schema.tasks, schema.projects, schema.goals, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(schema.user).where(eq(schema.user.id, userId));
    }
    await client.end();
  }
});
