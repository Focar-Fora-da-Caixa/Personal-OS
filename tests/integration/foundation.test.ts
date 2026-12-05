import assert from "node:assert/strict";
import { listReviews, listReviewEvents, readReview, readReviewWeek, reviewMetrics, saveWeeklyReview, reopenReview } from "../../src/features/reviews/repository";
import { readGoalHabits, readHabitGoals, saveHabitGoals } from "../../src/features/planning/repository";
import { readAreas, saveArea, changeAreaState } from "../../src/features/areas/repository";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import * as schema from "../../src/lib/db/schema";
import { ensureUserDefaults } from "../../src/features/settings/bootstrap";
import { listUserAreas } from "../../src/features/settings/repository";
import { archiveHabit, captureTask, createHabit, habitHistory, listHabitDays, listTasks, readPlan, recordHabit, savePlan, updateTask } from "../../src/features/daily/repository";
import { planningOptions, readWeek, saveGoal, saveProject, saveTaskLinks, saveWeek } from "../../src/features/planning/repository";
import { cancelPendingSchedule, changeHabitSchedule, createRecurrence, editRecurrence, materializeRecurrences, pauseHabit, resumeHabit, toggleRecurrence } from "../../src/features/routines/repository";
import { shiftDate, todayIn } from "../../src/features/daily/domain";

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
      for (const table of [schema.habitGoals, schema.habitLogs, schema.habitSchedules, schema.habits, schema.dailyPriorities, schema.dailyPlans, schema.taskEvents, schema.tasks, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, userId));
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
    const countBefore = (await listTasks(db, b)).length;
    await assert.rejects(captureTask(db, b, { title: "Foreign goal", scheduledDate: null, goalId }));
    assert.equal((await listTasks(db, b)).length, countBefore);
    const directTask = await captureTask(db, a, { title: "Ação direta", scheduledDate: null, goalId });
    assert.equal((await db.select().from(schema.taskGoals).where(and(eq(schema.taskGoals.userId, a), eq(schema.taskGoals.taskId, directTask))))[0].goalId, goalId);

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
      for (const table of [schema.habitGoals, schema.weeklyPriorities, schema.weeklyPlans, schema.taskGoals, schema.projectGoals, schema.taskEvents, schema.tasks, schema.projects, schema.goals, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(schema.user).where(eq(schema.user.id, userId));
    }
    await client.end();
  }
});

test("rotinas: geração concorrente idempotente e histórico de hábitos sem reescrita", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const pool = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 });
  const db = drizzle({ client: pool, schema, mode: "default" });
  const a = randomUUID(); const b = randomUUID(); const today = todayIn("America/Sao_Paulo"); const tomorrow = shiftDate(today, 1);
  const now = new Date(`${today}T15:00:00Z`);
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Teste de rotinas", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, a); await ensureUserDefaults(db, b);
    const [area] = await listUserAreas(db, a); const [other] = await listUserAreas(db, b);
    const template = { title: "Recorrente", description: "", areaId: area.id, projectId: null, frequency: "daily" as const, interval: 1, weekdays: [], monthDay: 1, startsOn: today, endsOn: null };
    const ruleId = await createRecurrence(db, a, "America/Sao_Paulo", 1, template);
    await assert.rejects(createRecurrence(db, b, "America/Sao_Paulo", 1, template));
    await Promise.all([materializeRecurrences(db, a, now), materializeRecurrences(db, a, now)]);
    const generated = await db.select().from(schema.tasks).where(and(eq(schema.tasks.userId, a), eq(schema.tasks.recurrenceRuleId, ruleId)));
    assert.equal(generated.length, 30); assert.equal(new Set(generated.map(task => task.occurrenceDate)).size, 30);
    const first = generated[0];
    await updateTask(db, a, { id: first.id, expectedVersion: 1, title: first.title, description: "", scheduledDate: first.scheduledDate, status: "done", archive: "yes" });
    await db.update(schema.taskRecurrenceRules).set({ nextGenerationOn: today }).where(eq(schema.taskRecurrenceRules.id, ruleId));
    await materializeRecurrences(db, a, now);
    assert.equal((await db.select().from(schema.tasks).where(eq(schema.tasks.recurrenceRuleId, ruleId))).length, 30);
    const [kept] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, first.id));
    assert.equal(kept.status, "done"); assert.ok(kept.archivedAt);
    await assert.rejects(toggleRecurrence(db, b, ruleId, 1, false));
    await toggleRecurrence(db, a, ruleId, 1, false);
    const later = shiftDate(today, 60);
    await materializeRecurrences(db, a, new Date(`${later}T15:00:00Z`));
    assert.equal((await db.select().from(schema.tasks).where(eq(schema.tasks.recurrenceRuleId, ruleId))).length, 30);
    await toggleRecurrence(db, a, ruleId, 2, true);
    await materializeRecurrences(db, a, new Date(`${later}T15:00:00Z`));
    const resumed = await db.select().from(schema.tasks).where(eq(schema.tasks.recurrenceRuleId, ruleId));
    assert.equal(resumed.length, 60);
    assert.equal(resumed.some(task => task.occurrenceDate! > shiftDate(today, 29) && task.occurrenceDate! < later), false);
    const habitId = await createHabit(db, a, "America/Sao_Paulo", today, { name: "Meta versionada", areaId: area.id, frequency: "daily", weekdays: [], target: "8", unit: "copos" });
    await recordHabit(db, a, today, { id: habitId, date: today, quantity: "4", expectedVersion: 0 });
    const change = { id: habitId, expectedVersion: 1, effectiveFrom: tomorrow, frequency: "daily" as const, weekdays: [], target: "10", unit: "copos" };
    await assert.rejects(changeHabitSchedule(db, b, "America/Sao_Paulo", today, change));
    await assert.rejects(changeHabitSchedule(db, a, "America/Sao_Paulo", today, { ...change, effectiveFrom: today }));
    await changeHabitSchedule(db, a, "America/Sao_Paulo", today, change);
    const [historical] = await habitHistory(db, a, today);
    assert.equal(Number(historical.target), 8); assert.equal(historical.log.state, "partial");
    assert.equal(Number((await listHabitDays(db, a, tomorrow))[0].schedule.target), 10);
    await cancelPendingSchedule(db, a, habitId, 2, today);
    assert.equal(Number((await listHabitDays(db, a, tomorrow))[0].schedule.target), 8);
    await assert.rejects(pauseHabit(db, a, today, { id: habitId, expectedVersion: 3, startsOn: today, endsOn: null, reason: "" }));
    await pauseHabit(db, a, today, { id: habitId, expectedVersion: 3, startsOn: tomorrow, endsOn: null, reason: "Descanso" });
    assert.equal((await listHabitDays(db, a, tomorrow)).length, 0);
    await assert.rejects(recordHabit(db, a, tomorrow, { id: habitId, date: tomorrow, quantity: "8", expectedVersion: 0 }));
    const [pause] = await db.select().from(schema.habitPauses).where(eq(schema.habitPauses.habitId, habitId));
    await resumeHabit(db, a, habitId, 4, pause.id, today);
    assert.equal((await listHabitDays(db, a, tomorrow)).length, 1);
    await assert.rejects(db.insert(schema.habitPauses).values({ id: randomUUID(), userId: b, habitId, startsOn: tomorrow }));
    await assert.rejects(db.insert(schema.tasks).values({ id: randomUUID(), userId: b, title: "Inválida", recurrenceRuleId: ruleId, occurrenceDate: tomorrow }));
    assert.ok(other.id);
  } finally {
    for (const userId of [a, b]) {
      for (const table of [schema.habitGoals, schema.habitLogs, schema.habitPauses, schema.habitSchedules, schema.habits, schema.taskEvents, schema.tasks, schema.taskRecurrenceRules, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, userId));
      await db.delete(schema.user).where(eq(schema.user.id, userId));
    }
    await pool.end();
  }
});

test("áreas: ordenação, isolamento, concorrência, arquivo e vínculos preservados", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Teste de áreas", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, a); await ensureUserDefaults(db, b);
    const input = { id: "", expectedVersion: 0, name: "Comunidade", description: "Servir", position: 1 };
    const id = await saveArea(db, a, input);
    let areas = await readAreas(db, a);
    assert.equal(areas[0].id, id);
    assert.deepEqual(areas.map(area => area.sortOrder), areas.map((_, i) => i));
    await assert.rejects(saveArea(db, b, { ...input, id, expectedVersion: 1 }));
    await assert.rejects(saveArea(db, a, { ...input, name: "COMUNIDADE" }));
    const attempts = await Promise.allSettled([1, 2].map(position => saveArea(db, a, { ...input, id, expectedVersion: 1, position, name: "Área própria" })));
    assert.equal(attempts.filter(item => item.status === "fulfilled").length, 1);
    await ensureUserDefaults(db, a);
    areas = await readAreas(db, a);
    assert.equal(areas.find(area => area.id === id)?.name, "Área própria");
    assert.deepEqual(areas.map(area => area.sortOrder), areas.map((_, i) => i));
    const goal = { id: "", expectedVersion: 0, title: "Meta da área", description: "", areaId: id, horizonMonths: 6, dueDate: null, status: "active" as const, manualProgress: 0, archive: "no" as const };
    const goalId = await saveGoal(db, a, goal);
    const project = { id: "", expectedVersion: 0, title: "Projeto da área", description: "", areaId: id, startDate: null, dueDate: null, status: "planned" as const, archive: "no" as const, goalIds: [] };
    const projectId = await saveProject(db, a, project);
    const taskId = await captureTask(db, a, { title: "Tarefa da área", scheduledDate: null, goalId });
    const habit = { name: "Hábito da área", areaId: id, frequency: "daily" as const, weekdays: [], target: "1", unit: "vez" };
    await createHabit(db, a, "America/Sao_Paulo", "2026-12-04", habit);
    assert.deepEqual((await readAreas(db, a)).find(area => area.id === id)?.counts, { tasks: 1, projects: 1, goals: 1, habits: 1 });
    await changeAreaState(db, a, { id, expectedVersion: 2, operation: "archive" });
    await ensureUserDefaults(db, a);
    assert.ok((await readAreas(db, a)).find(area => area.id === id)?.archivedAt);
    await assert.rejects(changeAreaState(db, b, { id, expectedVersion: 3, operation: "restore" }));
    await saveGoal(db, a, { ...goal, id: goalId, expectedVersion: 1, manualProgress: 20 });
    await saveProject(db, a, { ...project, id: projectId, expectedVersion: 1, title: "Projeto editado" });
    await saveTaskLinks(db, a, { id: taskId, expectedVersion: 1, areaId: id, projectId: null, goalIds: [goalId] });
    await assert.rejects(saveGoal(db, a, goal));
    await assert.rejects(saveProject(db, a, project));
    await assert.rejects(createHabit(db, a, "America/Sao_Paulo", "2026-12-04", habit));
    const freshTask = await captureTask(db, a, { title: "Sem área", scheduledDate: null });
    await assert.rejects(saveTaskLinks(db, a, { id: freshTask, expectedVersion: 1, areaId: id, projectId: null, goalIds: [] }));
    await changeAreaState(db, a, { id, expectedVersion: 3, operation: "restore" });
    areas = await readAreas(db, a);
    assert.equal(areas.at(-1)?.id, id);
    for (const area of areas.filter(area => area.id !== id)) {
      const current = (await readAreas(db, a)).find(item => item.id === area.id)!;
      await changeAreaState(db, a, { id: area.id, expectedVersion: current.version, operation: "archive" });
    }
    const last = (await readAreas(db, a)).find(area => area.id === id)!;
    await assert.rejects(changeAreaState(db, a, { id, expectedVersion: last.version, operation: "archive" }), /pelo menos uma/);
  } finally {
    for (const owner of [a, b]) {
      for (const table of [schema.habitGoals, schema.habitSchedules, schema.habits, schema.taskGoals, schema.projectGoals, schema.taskEvents, schema.tasks, schema.projects, schema.goals, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(schema.user).where(eq(schema.user.id, owner));
    }
    await client.end();
  }
});

test("hábitos e metas: vínculo múltiplo isolado, sem cópias e com histórico preservado", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Teste hábitos/metas", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, a); await ensureUserDefaults(db, b);
    const [area] = await listUserAreas(db, a), [otherArea] = await listUserAreas(db, b);
    const base = { id: "", expectedVersion: 0, title: "Meta do hábito", description: "", areaId: area.id, horizonMonths: 6, dueDate: null, status: "active" as const, manualProgress: 20, archive: "no" as const };
    const first = await saveGoal(db, a, base), second = await saveGoal(db, a, { ...base, title: "Outra meta" });
    const foreign = await saveGoal(db, b, { ...base, areaId: otherArea.id });
    const habitId = await createHabit(db, a, "America/Sao_Paulo", "2026-12-04", { name: "Prática", areaId: area.id, frequency: "daily", weekdays: [], target: "1", unit: "vez" });
    await saveHabitGoals(db, a, { id: habitId, expectedVersion: 1, goalIds: [first] });
    await assert.rejects(saveHabitGoals(db, a, { id: habitId, expectedVersion: 1, goalIds: [] }));
    await assert.rejects(saveHabitGoals(db, b, { id: habitId, expectedVersion: 2, goalIds: [] }));
    await assert.rejects(saveHabitGoals(db, a, { id: habitId, expectedVersion: 2, goalIds: [foreign] }));
    await assert.rejects(db.insert(schema.habitGoals).values({ userId: a, habitId, goalId: foreign }));
    assert.equal((await readGoalHabits(db, a, first))[0].id, habitId);
    assert.equal((await readGoalHabits(db, b, first)).length, 0);
    await recordHabit(db, a, "2026-12-04", { id: habitId, date: "2026-12-04", quantity: "1", expectedVersion: 0 });
    await saveHabitGoals(db, a, { id: habitId, expectedVersion: 2, goalIds: [] });
    assert.equal((await readHabitGoals(db, a, habitId)).length, 0);
    assert.equal((await db.select().from(schema.habitLogs).where(eq(schema.habitLogs.userId, a))).length, 1);
    await saveHabitGoals(db, a, { id: habitId, expectedVersion: 3, goalIds: [first, second] });
    assert.equal((await readHabitGoals(db, a, habitId)).length, 2);
    await saveGoal(db, a, { ...base, id: first, expectedVersion: 1, archive: "yes" });
    await saveHabitGoals(db, a, { id: habitId, expectedVersion: 4, goalIds: [] });
    assert.deepEqual((await readHabitGoals(db, a, habitId)).map(goal => goal.id), [first]);
    await archiveHabit(db, a, habitId, 5);
    assert.ok((await readGoalHabits(db, a, first))[0].archivedAt);
    await assert.rejects(saveHabitGoals(db, a, { id: habitId, expectedVersion: 6, goalIds: [] }));
    assert.equal((await db.select().from(schema.goals).where(eq(schema.goals.id, second)))[0].manualProgress, 20);
  } finally {
    for (const owner of [a, b]) {
      for (const table of [schema.habitGoals, schema.habitLogs, schema.habitSchedules, schema.habits, schema.taskGoals, schema.projectGoals, schema.taskEvents, schema.tasks, schema.projects, schema.goals, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(schema.user).where(eq(schema.user.id, owner));
    }
    await client.end();
  }
});

test("hábitos por período: acumulação exata, corte por data, nova regra e pausas", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema, mode: "default" });
  const owner = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values({ id: owner, name: "Teste por período", email: `${owner}@example.com`, emailVerified: true });
    await ensureUserDefaults(db, owner);
    const [area] = await listUserAreas(db, owner);
    const id = await createHabit(db, owner, "America/Sao_Paulo", "2026-12-07", { name: "Prática semanal", areaId: area.id, frequency: "weekly", weekdays: [], target: "0.3", unit: "hora", weekStartsOn: 1 });
    for (const [date, quantity] of [["2026-12-07", "0.1"], ["2026-12-08", "0.2"], ["2026-12-09", "0.1"]]) await recordHabit(db, owner, "2026-12-31", { id, date, quantity, expectedVersion: 0 });
    assert.equal((await listHabitDays(db, owner, "2026-12-08"))[0].period.total, "0.3");
    assert.equal((await listHabitDays(db, owner, "2026-12-08"))[0].period.completed, true);
    assert.equal((await listHabitDays(db, owner, "2026-12-09"))[0].period.total, "0.4");
    assert.equal((await listHabitDays(db, owner, "2026-12-14"))[0].period.total, "0");
    await db.update(schema.preferences).set({ weekStartsOn: 0 }).where(eq(schema.preferences.userId, owner));
    assert.equal((await listHabitDays(db, owner, "2026-12-13"))[0].period.startsOn, "2026-12-07");
    await changeHabitSchedule(db, owner, "America/Sao_Paulo", "2026-12-13", { id, expectedVersion: 1, effectiveFrom: "2026-12-14", frequency: "monthly", weekdays: [], target: "1", unit: "hora" }, 0);
    for (const [date, quantity] of [["2026-12-14", "0.25"], ["2026-12-15", "0.75"]]) await recordHabit(db, owner, "2026-12-31", { id, date, quantity, expectedVersion: 0 });
    assert.equal((await listHabitDays(db, owner, "2026-12-13"))[0].period.total, "0.4");
    const monthly = (await listHabitDays(db, owner, "2026-12-15"))[0];
    assert.equal(monthly.period.total, "1"); assert.equal(monthly.period.completed, true);
    assert.equal(monthly.period.startsOn, "2026-12-14"); assert.equal(monthly.period.endsOn, "2026-12-31");
    assert.equal((await listHabitDays(db, owner, "2027-01-01"))[0].period.total, "0");
    await pauseHabit(db, owner, "2026-12-15", { id, expectedVersion: 2, startsOn: "2026-12-16", endsOn: "2026-12-17", reason: "Pausa de teste" });
    assert.equal((await listHabitDays(db, owner, "2026-12-16")).length, 0);
    await assert.rejects(recordHabit(db, owner, "2026-12-31", { id, date: "2026-12-16", quantity: "1", expectedVersion: 0 }));
    assert.equal((await listHabitDays(db, owner, "2026-12-18"))[0].period.total, "1");
    assert.equal((await db.select().from(schema.habitLogs).where(eq(schema.habitLogs.userId, owner))).length, 5);
  } finally {
    for (const table of [schema.habitGoals, schema.habitLogs, schema.habitPauses, schema.habitSchedules, schema.habits, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, owner));
    await db.delete(schema.user).where(eq(schema.user.id, owner));
    await client.end();
  }
});

test("modelos recorrentes: editar preserva ocorrências, cursor, pausas e isolamento", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID();
  const today = todayIn("America/Sao_Paulo");
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Teste modelos", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, a); await ensureUserDefaults(db, b);
    const [, area] = await listUserAreas(db, a);
    const project = { id: "", expectedVersion: 0, title: "Novo contexto", description: "", areaId: area.id, startDate: null, dueDate: null, status: "planned" as const, archive: "no" as const, goalIds: [] };
    const projectId = await saveProject(db, a, project);
    const original = { title: "Original", description: "Texto original", areaId: null, projectId: null, frequency: "daily" as const, interval: 1, weekdays: [], monthDay: 1, startsOn: today, endsOn: shiftDate(today, 2) };
    const id = await createRecurrence(db, a, "America/Sao_Paulo", 1, original);
    await materializeRecurrences(db, a);
    const originalTasks = await listTasks(db, a);
    await updateTask(db, a, { id: originalTasks[0].id, expectedVersion: 1, title: "Execução concluída", description: "", scheduledDate: originalTasks[0].scheduledDate, status: "done", archive: "no" });
    await updateTask(db, a, { id: originalTasks[1].id, expectedVersion: 1, title: "Exceção arquivada", description: "", scheduledDate: shiftDate(today, 5), status: "todo", archive: "yes" });
    const before = await db.select().from(schema.tasks).where(eq(schema.tasks.userId, a));
    const [oldRule] = await db.select().from(schema.taskRecurrenceRules).where(eq(schema.taskRecurrenceRules.id, id));
    const edit = { ...original, id, expectedVersion: 1, startsOn: shiftDate(today, 9), nextGenerationOn: today, active: false, timezone: "Pacific/Auckland", weekStartsOn: 0, title: "Modelo novo", description: "Novas tarefas", frequency: "monthly" as const, monthDay: Number(shiftDate(today, 5).slice(-2)), projectId, endsOn: shiftDate(today, 60) };
    await assert.rejects(editRecurrence(db, b, edit));
    await assert.rejects(editRecurrence(db, a, { ...edit, endsOn: shiftDate(today, -1) }));
    await editRecurrence(db, a, edit);
    await assert.rejects(editRecurrence(db, a, edit));
    const [changed] = await db.select().from(schema.taskRecurrenceRules).where(eq(schema.taskRecurrenceRules.id, id));
    assert.equal(changed.startsOn, oldRule.startsOn); assert.equal(changed.nextGenerationOn, oldRule.nextGenerationOn);
    assert.equal(changed.timezone, oldRule.timezone); assert.equal(changed.weekStartsOn, oldRule.weekStartsOn);
    assert.deepEqual(await db.select().from(schema.tasks).where(eq(schema.tasks.userId, a)), before);
    await materializeRecurrences(db, a);
    const after = await db.select().from(schema.tasks).where(eq(schema.tasks.userId, a));
    const fresh = after.filter(task => !before.some(old => old.id === task.id));
    assert.ok(fresh.length > 0);
    assert.ok(fresh.every(task => task.title === "Modelo novo" && task.projectId === projectId && task.areaId === area.id));
    assert.deepEqual(after.filter(task => before.some(old => old.id === task.id)).sort((x,y) => x.id.localeCompare(y.id)), [...before].sort((x,y) => x.id.localeCompare(y.id)));
    assert.equal(new Set(after.map(task => task.occurrenceDate)).size, after.length);
    await toggleRecurrence(db, a, id, 2, false);
    await editRecurrence(db, a, { ...edit, expectedVersion: 3, title: "Ainda pausada" });
    const [paused] = await db.select().from(schema.taskRecurrenceRules).where(eq(schema.taskRecurrenceRules.id, id));
    assert.equal(paused.active, false);
    await materializeRecurrences(db, a);
    assert.equal((await db.select().from(schema.tasks).where(eq(schema.tasks.userId, a))).length, after.length);
  } finally {
    for (const owner of [a, b]) {
      for (const table of [schema.taskGoals, schema.projectGoals, schema.taskEvents, schema.tasks, schema.taskRecurrenceRules, schema.projects, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(schema.user).where(eq(schema.user.id, owner));
    }
    await client.end();
  }
});

test("revisões: rascunho, conclusão imutável, reabertura, busca e isolamento", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), today = "2026-12-04";
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Teste de revisão", email: `${id}@example.com`, emailVerified: true })));
    await ensureUserDefaults(db, a); await ensureUserDefaults(db, b);
    const [area] = await listUserAreas(db, a);
    const taskId = await captureTask(db, a, { title: "Planejada", scheduledDate: "2026-11-24" });
    await updateTask(db, a, { id: taskId, expectedVersion: 1, title: "Planejada", description: "", scheduledDate: "2026-11-24", status: "done", archive: "no" });
    const habitId = await createHabit(db, a, "America/Sao_Paulo", "2026-11-23", { name: "Prática", areaId: area.id, frequency: "daily", weekdays: [], target: "1", unit: "vez" });
    await recordHabit(db, a, today, { id: habitId, date: "2026-11-24", quantity: "1", expectedVersion: 0 });
    await recordHabit(db, a, today, { id: habitId, date: "2026-11-25", quantity: "0", expectedVersion: 0 });
    await saveWeek(db, a, 1, { startsOn: "2026-11-23", expectedVersion: 0, notes: "Foco anterior", first: null, second: null, third: null });
    const plannedWeek = await readWeek(db, a, "2026-11-25", 1);
    const base = { id: "", startsOn: "2026-11-23", endsOn: "2026-11-29", expectedVersion: 0, wins: "Reflexão: 100% presente", challenges: "", lessons: "Aprender", nextSteps: "Praticar", operation: "save" as const };
    const attempts = await Promise.allSettled([1, 2].map(() => saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, base)));
    assert.equal(attempts.filter(result => result.status === "fulfilled").length, 1);
    const success = attempts.find((result): result is PromiseFulfilledResult<string> => result.status === "fulfilled")!;
    const id = success.value;
    assert.equal((await listReviews(db, a, "REFLEXÃO", "draft")).length, 1);
    assert.equal((await listReviews(db, a, "100%", "all")).length, 1);
    assert.equal((await listReviews(db, a, "23/11/2026", "all")).length, 1);
    assert.equal((await listReviews(db, a, "' OR 1=1 --", "all")).length, 0);
    await assert.rejects(saveWeeklyReview(db, b, today, "America/Sao_Paulo", 1, { ...base, id, expectedVersion: 1 }));
    assert.equal(await readReview(db, b, id), undefined);
    assert.equal((await listReviewEvents(db, b, id)).length, 0);
    await saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, id, expectedVersion: 1, operation: "complete" });
    const completed = (await readReview(db, a, id))!;
    assert.equal(completed.state, "completed");
    assert.equal(completed.weeklyPlanId, plannedWeek.plan!.id);
    assert.equal(completed.metricsSnapshot!.plannedTasks, 1); assert.equal(completed.metricsSnapshot!.completedTasks, 1);
    assert.equal(completed.metricsSnapshot!.habitEntries, 1); assert.equal(completed.metricsSnapshot!.habitDays, 1);
    await updateTask(db, a, { id: taskId, expectedVersion: 2, title: "Reagendada", description: "", scheduledDate: "2026-12-03", status: "done", archive: "no" });
    assert.equal((await reviewMetrics(db, a, base.startsOn, base.endsOn, today)).plannedTasks, 0);
    assert.equal((await readReview(db, a, id))!.metricsSnapshot!.plannedTasks, 1);
    await assert.rejects(saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, id, expectedVersion: 2 }), /Reabra/);
    await assert.rejects(reopenReview(db, b, { id, expectedVersion: 2 }));
    await reopenReview(db, a, { id, expectedVersion: 2 });
    assert.equal((await readReview(db, a, id))!.state, "draft");
    await saveWeeklyReview(db, a, today, "America/Sao_Paulo", 0, { ...base, id, expectedVersion: 3, wins: "Semana ajustada" });
    await assert.rejects(saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, id, expectedVersion: 3 }));
    assert.equal((await readReviewWeek(db, a, "2026-11-25", 0)).startsOn, base.startsOn);
    await assert.rejects(saveWeeklyReview(db, a, today, "America/Sao_Paulo", 0, { ...base, startsOn: "2026-11-22", endsOn: "2026-11-28" }));
    await saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, id, expectedVersion: 4, operation: "complete", wins: "Semana ajustada" });
    const history = await listReviewEvents(db, a, id);
    assert.equal(history.length, 3);
    assert.equal(history.at(-1)!.answers!.wins, base.wins);
    assert.equal(history.at(-1)!.metricsSnapshot!.plannedTasks, 1);
    assert.equal(history[0].metricsSnapshot!.plannedTasks, 0);
    assert.equal((await listReviews(db, a, "Reflexão", "completed")).length, 1);
    await assert.rejects(saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, startsOn: "2026-12-07", endsOn: "2026-12-13" }));
    await assert.rejects(saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, startsOn: "2026-11-30", endsOn: "2026-12-06", operation: "complete" }));
    await assert.rejects(saveWeeklyReview(db, a, today, "America/Sao_Paulo", 1, { ...base, startsOn: "2026-11-16", endsOn: "2026-11-22", wins: "", lessons: "", nextSteps: "", operation: "complete" }));
    await saveWeeklyReview(db, b, today, "America/Sao_Paulo", 1, { ...base, wins: "Segredo B" });
    assert.equal((await listReviews(db, a, "Segredo B", "all")).length, 0);
    await assert.rejects(db.insert(schema.reviewEvents).values({ id: randomUUID(), userId: b, reviewId: id, kind: "reopened", reviewVersion: 99, templateVersion: 1 }));
  } finally {
    for (const owner of [a, b]) {
      for (const table of [schema.reviewEvents, schema.reviews, schema.weeklyPriorities, schema.weeklyPlans, schema.habitLogs, schema.habitSchedules, schema.habits, schema.taskEvents, schema.tasks, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(schema.user).where(eq(schema.user.id, owner));
    }
    await client.end();
  }
});

test("Calendar: state single use, session and subject binding, encrypted grants, refresh lease, disconnect fence", async () => {
  const { beginAuthorization, finishAuthorization, calendarToken, disconnectCalendar, connectionStatus, selectedCalendars, saveSelections, invalidateAccess } = await import("../../src/features/calendar/repository");
  const { CALENDAR_SCOPES } = await import("../../src/features/calendar/provider");
  const { ResponseBodyError } = await import("openid-client");
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), sessionId = randomUUID();
  const config = { BETTER_AUTH_URL: "http://localhost:3100", BETTER_AUTH_SECRET: "integration-calendar-secret-".repeat(3), GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret", OWNER_EMAIL: `${a}@example.com` };
  let state = "", exchanges = 0, refreshes = 0;
  let grantedSubject = "google-owner", grantedScopes = CALENDAR_SCOPES, failure: Error | null = null;
  let releaseRefresh: (() => void) | undefined;
  let waitRefresh: Promise<void> | undefined;
  const provider = {
    async authorize(_config: unknown, nextState: string) { state = nextState; return "https://accounts.google.com/o/oauth2/v2/auth"; },
    async exchange() { exchanges++; return { accessToken: "access-plaintext", refreshToken: "refresh-plaintext", expiresIn: 3600, scopes: grantedScopes, subject: grantedSubject, email: config.OWNER_EMAIL, emailVerified: true }; },
    async refresh() { refreshes++; if (waitRefresh) await waitRefresh; if (failure) throw failure; return { accessToken: "renewed-plaintext", expiresIn: 3600 }; },
  };
  const begin = () => beginAuthorization(db, config, a, sessionId, config.OWNER_EMAIL, provider);
  const finish = (sid = sessionId, owner = a, rawState = state) => finishAuthorization(db, config, owner, sid, config.OWNER_EMAIL, new URLSearchParams({ state: rawState, code: "one-use-code" }), provider);
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "Calendar test", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(schema.account).values({ id: randomUUID(), userId: a, providerId: "google", accountId: "google-owner" });
    await db.insert(schema.session).values({ id: sessionId, userId: a, token: randomUUID(), expiresAt: new Date(Date.now() + 3600000) });
    await begin(); await assert.rejects(finish(randomUUID())); await assert.rejects(finish(sessionId, b)); assert.equal(exchanges, 0);
    const initialState = state;
    assert.equal(await finish(), "connected"); await assert.rejects(finish(sessionId, a, initialState)); assert.equal(exchanges, 1);
    let [row] = await db.select().from(schema.googleConnections).where(eq(schema.googleConnections.userId, a));
    assert.equal(row.accessToken!.includes("access-plaintext"), false); assert.equal(row.refreshToken!.includes("refresh-plaintext"), false);
    assert.equal((await calendarToken(db, config, a, provider)).token, "access-plaintext"); assert.equal(refreshes, 0);
    await assert.rejects(calendarToken(db, config, b, provider));
    await saveSelections(db, a, row.generation, row.version, [{ calendarId: "Owner@Google", title: "Personal", color: null }]);
    await assert.rejects(saveSelections(db, a, row.generation, row.version, [])); assert.equal((await selectedCalendars(db, b)).length, 0);
    assert.equal((await selectedCalendars(db, a)).length, 1);
    await invalidateAccess(db, a, row.generation);
    const [t1, t2] = await Promise.all([calendarToken(db, config, a, provider), calendarToken(db, config, a, provider)]);
    assert.equal(t1.token, "renewed-plaintext"); assert.equal(t2.token, "renewed-plaintext"); assert.equal(refreshes, 1);
    await begin(); grantedSubject = "wrong-google-account"; await assert.rejects(finish()); grantedSubject = "google-owner";
    await begin(); grantedScopes = [CALENDAR_SCOPES[0]]; await assert.rejects(finish()); grantedScopes = CALENDAR_SCOPES;
    await begin(); const staleState = state; await disconnectCalendar(db, a); await assert.rejects(finish(sessionId, a, staleState));
    assert.equal((await connectionStatus(db, a)).state, "disconnected"); assert.equal((await selectedCalendars(db, a)).length, 0);
    await begin(); await finish();
    [row] = await db.select().from(schema.googleConnections).where(eq(schema.googleConnections.userId, a));
    await invalidateAccess(db, a, row.generation);
    waitRefresh = new Promise<void>(resolve => { releaseRefresh = resolve; });
    const inFlight = calendarToken(db, config, a, provider);
    while (refreshes < 2) await new Promise(r => setTimeout(r, 10));
    await disconnectCalendar(db, a); releaseRefresh!(); await assert.rejects(inFlight); waitRefresh = undefined;
    assert.equal((await connectionStatus(db, a)).state, "disconnected");
    await begin(); await finish(); [row] = await db.select().from(schema.googleConnections).where(eq(schema.googleConnections.userId, a));
    await invalidateAccess(db, a, row.generation);
    // The SDK error carries only a classification here; no remote body is surfaced.
    failure = new ResponseBodyError("revoked", { cause: { error: "invalid_grant" }, response: new Response(null, { status: 400 }) });
    await assert.rejects(calendarToken(db, config, a, provider));
    assert.equal((await connectionStatus(db, a)).state, "needs_reauth");
    let signalAuthorize!: () => void, finishAuthorize!: () => void;
    const enteredAuthorize = new Promise<void>(resolve => { signalAuthorize = resolve; });
    const pausedAuthorize = new Promise<void>(resolve => { finishAuthorize = resolve; });
    const starting = beginAuthorization(db, config, a, sessionId, config.OWNER_EMAIL, { ...provider, async authorize(c, nextState) {
      const authUrl = await provider.authorize(c, nextState); signalAuthorize(); await pausedAuthorize; return authUrl;
    } });
    await enteredAuthorize; await disconnectCalendar(db, a); finishAuthorize(); await starting;
    await assert.rejects(finish()); assert.equal((await connectionStatus(db, a)).state, "disconnected");
    await begin(); await db.delete(schema.session).where(eq(schema.session.id, sessionId)); await assert.rejects(finish());
    assert.equal((await connectionStatus(db, a)).state, "disconnected");
  } finally {
    releaseRefresh?.();
    await db.delete(schema.user).where(eq(schema.user.id, a)); await db.delete(schema.user).where(eq(schema.user.id, b)); await client.end();
  }
});

test("iCloud: credentials and selections are private per user; reconnect/disconnect fences in-flight work", async () => {
  const { connectICloud, disconnectICloud, icloudRead, icloudSelections, icloudStatus, saveICloudSelections } = await import("../../src/features/calendar/icloud/repository");
  const { ICloudError } = await import("../../src/features/calendar/icloud/provider");
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
  const db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), secret = "icloud-test-secret".repeat(4), password = "aaaa-bbbb-cccc-dddd";
  const provider = {
    async connect(email: string, pass: string) { return { credentials: { email, password: pass, homeUrl: `https://caldav.icloud.com/${email.startsWith("a") ? "123" : "456"}/calendars/` }, calendars: [] }; },
    async calendars() { return []; }, async events() { return []; },
  };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, name: "iCloud test", email: `${id}@example.com`, emailVerified: true })));
    await connectICloud(db, secret, a, "a@example.com", password, 0, provider);
    await connectICloud(db, secret, b, "b@example.com", password, 0, provider);
    const [stored] = await db.select().from(schema.icloudConnections).where(eq(schema.icloudConnections.userId, a));
    assert.equal(stored.credentials!.includes(password), false);
    assert.equal((await icloudRead(db, secret, a, async c => c.homeUrl)).data, "https://caldav.icloud.com/123/calendars/");
    assert.equal((await icloudRead(db, secret, b, async c => c.email)).data, "b@example.com");
    await saveICloudSelections(db, a, stored.generation, stored.version, [{ calendarId: "https://caldav.icloud.com/123/calendars/one/", title: "Private A", color: null }]);
    assert.equal((await icloudSelections(db, b)).length, 0); assert.equal((await icloudSelections(db, a))[0].title, "Private A");
    await assert.rejects(saveICloudSelections(db, a, stored.generation, stored.version, []));
    await assert.rejects(connectICloud(db, secret, a, "a@example.com", password, (await icloudStatus(db, a)).version, provider), /Aguarde/);
    // A connection read completed after disconnect must not return private data.
    let readEntered!: () => void, releaseRead!: () => void;
    const entered = new Promise<void>(r => { readEntered = r; }), paused = new Promise<void>(r => { releaseRead = r; });
    const reading = icloudRead(db, secret, a, async () => { readEntered(); await paused; return "private event"; });
    await entered; await disconnectICloud(db, a); releaseRead(); await assert.rejects(reading);
    assert.equal((await icloudSelections(db, a)).length, 0);
    // Reserve a fresh attempt, disconnect during the remote call, then release it.
    await db.update(schema.icloudConnections).set({ attemptedAt: null }).where(eq(schema.icloudConnections.userId, a));
    let connectEntered!: () => void, releaseConnect!: () => void;
    const didConnect = new Promise<void>(r => { connectEntered = r; }), pending = new Promise<void>(r => { releaseConnect = r; });
    const connecting = connectICloud(db, secret, a, "a@example.com", password, (await icloudStatus(db, a)).version, { ...provider, async connect(email, pass) { connectEntered(); await pending; return provider.connect(email, pass); } });
    await didConnect; await disconnectICloud(db, a); releaseConnect(); await assert.rejects(connecting);
    assert.equal((await icloudStatus(db, a)).state, "disconnected");
    // Revoked credentials are erased, while temporary errors retain a usable grant.
    await assert.rejects(icloudRead(db, secret, b, async () => { throw new ICloudError("unavailable"); }));
    assert.equal((await icloudStatus(db, b)).state, "active");
    await assert.rejects(icloudRead(db, secret, b, async () => { throw new ICloudError("credentials"); }));
    assert.equal((await icloudStatus(db, b)).state, "needs_reauth");
    const [revoked] = await db.select().from(schema.icloudConnections).where(eq(schema.icloudConnections.userId, b)); assert.equal(revoked.credentials, null);
    await db.update(schema.icloudConnections).set({ attemptedAt: null }).where(eq(schema.icloudConnections.userId, a));
    await connectICloud(db, secret, a, "a@example.com", password, (await icloudStatus(db, a)).version, provider);
    await assert.rejects(icloudRead(db, "wrong-key".repeat(8), a, async () => "never")); assert.equal((await icloudStatus(db, a)).state, "needs_reauth");
  } finally { await db.delete(schema.user).where(eq(schema.user.id, a)); await db.delete(schema.user).where(eq(schema.user.id, b)); await client.end(); }
});

test("beta Google: real OAuth handler registers two users, rejects forged/unverified sign-ins and extra scopes", async () => {
  const { createAppAuth } = await import("../../src/lib/auth/configuration");
  const { generateKeyPairSync, sign } = await import("node:crypto");
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
  const db = drizzle({ client, schema, mode: "default" });
  const base = "http://localhost:3117", tag = randomUUID(), originalFetch = globalThis.fetch;
  const config = { BETTER_AUTH_URL: base, BETTER_AUTH_SECRET: "beta-auth-protocol-test-".repeat(3), GOOGLE_CLIENT_ID: "beta-client", GOOGLE_CLIENT_SECRET: "beta-client-secret", OWNER_EMAIL: "legacy-owner@example.com", OWNER_GOOGLE_SUB: "legacy-owner-subject" };
  const auth = createAppAuth(db, config), { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  type Profile = { sub: string; email: string; verified: boolean; name: string };
  const codes = new Map<string, { profile: Profile; nonce: string | null }>();
  let exchanges = 0;
  globalThis.fetch = async (input, init) => {
    const endpoint = String(input);
    if (endpoint === "https://www.googleapis.com/oauth2/v3/certs") return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: tag, alg: "RS256", use: "sig" }] });
    assert.equal(endpoint, "https://oauth2.googleapis.com/token");
    const body = new URLSearchParams(String(init?.body)); exchanges++;
    assert.ok((body.get("code_verifier")?.length ?? 0) >= 43); assert.equal(body.get("client_id"), config.GOOGLE_CLIENT_ID);
    assert.equal(body.get("redirect_uri"), `${base}/api/auth/callback/google`);
    const record = codes.get(body.get("code") ?? ""); assert.ok(record);
    const { profile, nonce } = record; const now = Math.floor(Date.now() / 1000);
    const payload = `${encode({ alg: "RS256", kid: tag })}.${encode({ iss: "https://accounts.google.com", aud: config.GOOGLE_CLIENT_ID, sub: profile.sub, email: profile.email, email_verified: profile.verified, name: profile.name, iat: now, exp: now + 3600, ...(nonce ? { nonce } : {}) })}`;
    return Response.json({ token_type: "Bearer", expires_in: 3600, scope: "openid email profile", access_token: "synthetic-access", id_token: `${payload}.${sign("RSA-SHA256", Buffer.from(payload), privateKey).toString("base64url")}` });
  };
  const headers = { Origin: base, "Content-Type": "application/json", "X-Forwarded-For": "127.0.0.1" };
  const cookies = (r: Response) => r.headers.getSetCookie().map(v => v.split(";")[0]).join("; ");
  const start = async (extra: Record<string, unknown> = {}) => auth.handler(new Request(`${base}/api/auth/sign-in/social`, { method: "POST", headers, body: JSON.stringify({ provider: "google", callbackURL: "/", errorCallbackURL: "/login?error=access", ...extra }) }));
  async function login(profile: Profile) {
    const response = await start(); assert.equal(response.status, 200);
    const data = await response.json(), google = new URL(data.url);
    assert.deepEqual(google.searchParams.get("scope")!.split(" ").sort(), ["email", "openid", "profile"]);
    assert.notEqual(google.searchParams.get("include_granted_scopes"), "true"); assert.equal(google.searchParams.get("code_challenge_method"), "S256");
    const code = randomUUID(); codes.set(code, { profile, nonce: google.searchParams.get("nonce") });
    const callback = new URL(`${base}/api/auth/callback/google`); callback.search = new URLSearchParams({ code, state: google.searchParams.get("state")! }).toString();
    return auth.handler(new Request(callback, { headers: { Cookie: cookies(response) } }));
  }
  const emails = [`a-${tag}@example.com`, `b-${tag}@example.com`, `unverified-${tag}@example.com`];
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    assert.equal((await start({ scopes: ["https://www.googleapis.com/auth/calendar.events.readonly"] })).status, 400);
    assert.equal((await start({ additionalParams: { include_granted_scopes: "true" } })).status, 400);
    assert.equal((await start({ callbackURL: "https://evil.example/" })).status, 403);
    assert.equal((await start({ idToken: { token: "forged-token" } })).status, 404);
    const first = await login({ sub: `first-${tag}`, email: emails[0], verified: true, name: "Beta A" });
    assert.equal(first.status, 302); assert.ok(first.headers.get("location")?.endsWith("/"));
    const firstCookie = cookies(first); assert.ok(firstCookie.includes("session_token"));
    const second = await login({ sub: `second-${tag}`, email: emails[1], verified: true, name: "Beta B" });
    assert.equal(second.status, 302); const secondCookie = cookies(second); assert.ok(secondCookie.includes("session_token"));
    const a = await auth.api.getSession({ headers: new Headers({ Cookie: firstCookie }) }), b = await auth.api.getSession({ headers: new Headers({ Cookie: secondCookie }) });
    assert.ok(a && b); assert.notEqual(a.user.id, b.user.id); assert.equal(a.user.email, emails[0]); assert.equal(b.user.email, emails[1]);
    await Promise.all([ensureUserDefaults(db, a.user.id), ensureUserDefaults(db, a.user.id), ensureUserDefaults(db, b.user.id)]);
    const areasA = await listUserAreas(db, a.user.id), areasB = await listUserAreas(db, b.user.id);
    assert.equal(areasA.length, 8); assert.equal(areasB.length, 8); assert.ok(areasA.every(area => !areasB.some(other => other.id === area.id)));
    const task = await captureTask(db, a.user.id, { title: "Private beta A", scheduledDate: null });
    assert.equal((await listTasks(db, b.user.id)).length, 0);
    await assert.rejects(updateTask(db, b.user.id, { id: task, title: "Attack", description: "", status: "done", archive: "no", scheduledDate: null, expectedVersion: 1 }));
    const repeat = await login({ sub: `first-${tag}`, email: emails[0], verified: true, name: "Beta A" });
    const again = await auth.api.getSession({ headers: new Headers({ Cookie: cookies(repeat) }) }); assert.equal(again!.user.id, a.user.id);
    const count = exchanges;
    const invalid = await auth.handler(new Request(`${base}/api/auth/callback/google?code=invalid&state=forged-state`)); assert.equal(invalid.status, 302); assert.equal(exchanges, count);
    const denied = await login({ sub: `unverified-${tag}`, email: emails[2], verified: false, name: "Unverified" }); assert.equal(cookies(denied).includes("session_token="), false);
    assert.equal((await db.select().from(schema.user).where(eq(schema.user.email, emails[2]))).length, 0);
    const collision = await login({ sub: `different-subject-${tag}`, email: emails[0], verified: true, name: "Collision" }); assert.equal(cookies(collision).includes("session_token="), false);
    const signout = await auth.handler(new Request(`${base}/api/auth/sign-out`, { method: "POST", headers: { ...headers, Cookie: firstCookie }, body: "{}" })); assert.equal(signout.status, 200);
    assert.equal(await auth.api.getSession({ headers: new Headers({ Cookie: firstCookie }) }), null);
  } finally {
    globalThis.fetch = originalFetch;
    for (const email of emails) {
      const [person] = await db.select().from(schema.user).where(eq(schema.user.email, email)); if (!person) continue;
      for (const table of [schema.taskEvents, schema.tasks, schema.personalValues, schema.areas]) await db.delete(table).where(eq(table.userId, person.id));
      await db.delete(schema.user).where(eq(schema.user.id, person.id));
    }
    await db.delete(schema.verification).where(sql`${schema.verification.expiresAt} < NOW()`);
    await client.end();
  }
});

test("finance: exact monthly cash, planned amounts, atomic transfers, corrections, idempotency and tenant isolation", async () => {
  const { accountInput, entryInput, transferInput, categoryInput } = await import("../../src/features/finance/domain");
  const { ensureFinanceDefaults, financeOptions, financeSummary, saveAccount, saveEntry, saveCategory, createTransfer, readEntry, listEntries, archiveFinanceItem, voidEntry } = await import("../../src/features/finance/repository");
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), today = "2026-12-04";
  const checking = randomUUID(), reserve = randomUUID(), other = randomUUID();
  const accountData = (id: string, name: string, isReserve = false) => accountInput.parse({ id, expectedVersion: 0, name, kind: "checking", openingBalanceMinor: "0,00", openingDate: "2026-11-01", isReserve: isReserve ? "yes" : "no" });
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a, b].map(id => ({ id, email: `${id}@example.com`, name: "Finance test", emailVerified: true })));
    await Promise.all([ensureFinanceDefaults(db, a), ensureFinanceDefaults(db, a), ensureFinanceDefaults(db, b)]);
    const ca = (await financeOptions(db, a)).categories, cb = (await financeOptions(db, b)).categories; assert.equal(ca.length, 7);
    const incomeCategory = ca.find(c => c.kind === "income")!, expenseCategory = ca.find(c => c.kind === "expense")!;
    await saveAccount(db, a, today, accountData(checking, "Corrente")); await saveAccount(db, a, today, accountData(reserve, "Reserva", true)); await saveAccount(db, b, today, accountData(other, "B"));
    const incomeId = randomUUID(), expenseId = randomUUID();
    const income = entryInput.parse({ id: incomeId, expectedVersion: 0, accountId: checking, categoryId: incomeCategory.id, description: "Recebido em dezembro", amountMinor: "1.000,00", kind: "income", status: "settled", occurredOn: "2026-11-30", settledOn: today, notes: "" });
    const expense = entryInput.parse({ ...income, id: expenseId, amountMinor: "600,00", categoryId: expenseCategory.id, kind: "expense", occurredOn: today, description: "Pago" });
    await Promise.all([saveEntry(db, a, today, income), saveEntry(db, a, today, income)]); await saveEntry(db, a, today, expense);
    await saveEntry(db, a, today, entryInput.parse({ ...income, id: randomUUID(), amountMinor: "500,00", status: "planned", occurredOn: "2026-12-20", settledOn: "", description: "A receber" }));
    await saveEntry(db, a, today, entryInput.parse({ ...expense, id: randomUUID(), amountMinor: "200,00", status: "planned", occurredOn: "2026-12-20", settledOn: "", description: "A pagar" }));
    const transfer = transferInput.parse({ id: randomUUID(), fromAccountId: checking, toAccountId: reserve, amountMinor: "200,00", occurredOn: today, description: "Aporte na reserva" });
    await Promise.all([createTransfer(db, a, today, transfer), createTransfer(db, a, today, transfer)]);
    const legs = await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.transferId, transfer.id)); assert.equal(legs.length, 2);
    let summary = await financeSummary(db, a, "2026-12", today);
    assert.equal(summary.income, "100000"); assert.equal(summary.expense, "60000"); assert.equal(summary.net, "40000"); assert.equal(summary.reference, "20000"); assert.equal(summary.rate, "40,00%");
    assert.equal(summary.reserve, "20000"); assert.equal(summary.totalBalance, "40000"); assert.equal(summary.balances.find(c => c.id === checking)!.balance, "20000");
    assert.equal(summary.plannedIncome, "50000"); assert.equal(summary.plannedExpense, "20000");
    assert.equal((await financeSummary(db, a, "2026-11", today)).income, "0"); assert.equal((await financeSummary(db, b, "2026-12", today)).totalBalance, "0");
    assert.equal(await readEntry(db, b, incomeId), null); assert.equal((await listEntries(db, b, "2026-12")).length, 0);
    await assert.rejects(saveEntry(db, b, today, { ...expense, expectedVersion: 1 }));
    await assert.rejects(saveEntry(db, a, today, { ...income, id: randomUUID(), accountId: other }));
    await assert.rejects(saveEntry(db, a, today, { ...income, id: randomUUID(), categoryId: cb[0].id }));
    await assert.rejects(saveEntry(db, a, today, { ...income, id: randomUUID(), categoryId: expenseCategory.id }));
    await assert.rejects(saveEntry(db, a, today, { ...income, id: randomUUID(), settledOn: "2026-12-05" }));
    await assert.rejects(saveEntry(db, a, today, { ...income, id: randomUUID(), occurredOn: "2026-10-31" }));
    await assert.rejects(createTransfer(db, a, today, { ...transfer, id: randomUUID(), toAccountId: other }));
    await assert.rejects(saveEntry(db, a, today, { ...expense, id: legs[0].id, expectedVersion: 1 }));
    await assert.rejects(saveAccount(db, a, today, { ...accountData(checking, "Corrente"), expectedVersion: 1, openingBalanceMinor: "100" }));
    await assert.rejects(saveCategory(db, a, categoryInput.parse({ id: incomeCategory.id, expectedVersion: 1, name: "Novo tipo", kind: "expense" })));
    await saveEntry(db, a, today, { ...expense, expectedVersion: 1, amountMinor: "65000" });
    const edits = await Promise.allSettled([saveEntry(db, a, today, { ...expense, expectedVersion: 2, amountMinor: "70000" }), saveEntry(db, a, today, { ...expense, expectedVersion: 2, amountMinor: "80000" })]);
    assert.equal(edits.filter(e => e.status === "fulfilled").length, 1);
    const corrected = await readEntry(db, a, expenseId); assert.equal(corrected!.history.length, 3); assert.equal(corrected!.history.at(-1)!.snapshot.amountMinor, "60000");
    summary = await financeSummary(db, a, "2026-12", today); assert.equal(summary.net, (100000n - BigInt(corrected!.entry.amountMinor)).toString());
    await archiveFinanceItem(db, a, "account", reserve, 1, true); assert.equal((await financeSummary(db, a, "2026-12", today)).reserve, "20000");
    await assert.rejects(createTransfer(db, a, today, { ...transfer, id: randomUUID() }));
    await voidEntry(db, a, legs[0].id, 1);
    const voidLegs = await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.transferId, transfer.id)); assert.ok(voidLegs.every(l => l.status === "void" && l.version === 2));
    assert.equal((await financeSummary(db, a, "2026-12", today)).reserve, "0"); await assert.rejects(createTransfer(db, a, today, transfer));
    await voidEntry(db, a, incomeId, 1); assert.equal((await financeSummary(db, a, "2026-12", today)).rate, null);
    await assert.rejects(voidEntry(db, b, expenseId, corrected!.entry.version));
    // Monthly totals must include more than the visible page.
    for (let i = 0; i < 51; i++) await saveEntry(db, a, today, { ...income, id: randomUUID(), amountMinor: "1", description: `Centavo ${i}` });
    assert.equal((await listEntries(db, a, "2026-12")).length, 51); assert.equal((await financeSummary(db, a, "2026-12", today)).income, "51");
    await assert.rejects(db.insert(schema.financeTransactions).values({ id: randomUUID(), userId: a, accountId: other, categoryId: incomeCategory.id, description: "Foreign account", amountMinor: "100", kind: "income", status: "settled", occurredOn: today, settledOn: today }));
  } finally {
    for (const owner of [a, b]) {
      for (const table of [schema.financeEvents, schema.financeTransactions, schema.financeTransfers, schema.financeCategories, schema.financeAccounts]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(schema.user).where(eq(schema.user.id, owner));
    }
    await client.end();
  }
});

test("finance planning: budgets, generated forecasts, permanent occurrence identity and tenant boundaries", async () => {
  const { budgetInput, financeRuleInput } = await import("../../src/features/finance/planning-domain");
  const { readBudgets, saveBudget, toggleBudget, saveFinancialRule, materializeFinancialRules, toggleFinancialRule, listFinancialRules } = await import("../../src/features/finance/planning-repository");
  const { accountInput, entryInput } = await import("../../src/features/finance/domain");
  const { ensureFinanceDefaults, financeOptions, saveAccount, saveEntry, financeSummary, voidEntry } = await import("../../src/features/finance/repository");
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), account = randomUUID(), today = "2026-12-04";
  try {
    await migrate(db, { migrationsFolder: "db/migrations" }); await db.insert(schema.user).values([a, b].map(id => ({ id, email: `${id}@example.com`, name: "Financial planning", emailVerified: true })));
    await ensureFinanceDefaults(db, a); await ensureFinanceDefaults(db, b);
    const categories = (await financeOptions(db, a)).categories, cat = categories.find(c => c.kind === "expense")!, incomeCat = categories.find(c => c.kind === "income")!, otherCategory = (await financeOptions(db, b)).categories[0];
    await saveAccount(db, a, today, accountInput.parse({ id: account, expectedVersion: 0, name: "Account", kind: "checking", openingBalanceMinor: "0,00", openingDate: "2026-01-01", isReserve: "no" }));
    const budget = budgetInput.parse({ id: randomUUID(), expectedVersion: 0, month: "2026-12", categoryId: cat.id, amountMinor: "1.000,00" });
    await Promise.all([saveBudget(db, a, budget), saveBudget(db, a, budget)]);
    await assert.rejects(saveBudget(db, a, { ...budget, id: randomUUID() }));
    await assert.rejects(saveBudget(db, a, { ...budget, id: randomUUID(), categoryId: otherCategory.id }));
    await assert.rejects(saveBudget(db, a, { ...budget, id: randomUUID(), categoryId: incomeCat.id }));
    const entry = entryInput.parse({ id: randomUUID(), expectedVersion: 0, accountId: account, categoryId: cat.id, description: "Paid", amountMinor: "600,00", kind: "expense", status: "settled", occurredOn: "2026-11-30", settledOn: today, notes: "" });
    await saveEntry(db, a, today, entry);
    const rule = financeRuleInput.parse({ id: randomUUID(), expectedVersion: 0, accountId: account, categoryId: cat.id, description: "Daily forecast", notes: "", amountMinor: "10,00", kind: "expense", frequency: "daily", interval: 1, weekdays: [], monthDay: 4, startsOn: today, endsOn: "" });
    await saveFinancialRule(db, a, today, 1, rule);
    await Promise.all([materializeFinancialRules(db, a, today), materializeFinancialRules(db, a, today)]);
    let generated = await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.recurrenceRuleId, rule.id)); assert.equal(generated.length, 30); assert.ok(generated.every(e => e.status === "planned" && e.settledOn === null));
    const budgetRows = await readBudgets(db, a, "2026-12", today); assert.equal(budgetRows[0].paid, "60000"); assert.equal(budgetRows[0].planned, "28000"); assert.equal(budgetRows[0].remaining, "40000");
    assert.equal((await readBudgets(db, b, "2026-12", today)).length, 0); await assert.rejects(toggleBudget(db, b, budget.id, 1, false));
    const occurrence = generated.find(e => e.recurrenceDate === today)!;
    await saveEntry(db, a, today, { ...entry, id: occurrence.id, description: occurrence.description, expectedVersion: 1, amountMinor: occurrence.amountMinor, status: "planned", settledOn: null, occurredOn: "2026-12-20" });
    await voidEntry(db, a, occurrence.id, 2); await materializeFinancialRules(db, a, today);
    generated = await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.recurrenceRuleId, rule.id)); assert.equal(generated.length, 30); assert.equal(generated.find(e => e.id === occurrence.id)!.status, "void");
    await saveFinancialRule(db, a, today, 1, { ...rule, expectedVersion: 1, amountMinor: "2000", description: "Future edit" });
    assert.equal((await listFinancialRules(db, a))[0].nextGenerationOn, "2027-01-03");
    await materializeFinancialRules(db, a, "2026-12-05"); generated = await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.recurrenceRuleId, rule.id)); assert.equal(generated.length, 31);
    assert.equal(generated.find(e => e.recurrenceDate === "2027-01-03")!.amountMinor, "2000"); assert.equal(generated.find(e => e.recurrenceDate === "2026-12-05")!.amountMinor, "1000");
    await toggleFinancialRule(db, a, rule.id, 2, false, today); await materializeFinancialRules(db, a, "2026-12-10"); assert.equal((await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.recurrenceRuleId, rule.id))).length, 31);
    await toggleFinancialRule(db, a, rule.id, 3, true, today); await materializeFinancialRules(db, a, "2027-02-01"); const afterPause = await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.recurrenceRuleId, rule.id)); assert.equal(afterPause.some(e => e.recurrenceDate === "2027-01-10"), false);
    await assert.rejects(toggleFinancialRule(db, b, rule.id, 4, false, today)); await assert.rejects(saveFinancialRule(db, a, today, 1, { ...rule, id: randomUUID(), categoryId: otherCategory.id }));
    assert.equal((await financeSummary(db, a, "2026-12", today)).expense, "60000");
    await toggleBudget(db, a, budget.id, 1, false); assert.equal((await readBudgets(db, a, "2026-12", today))[0].active, false);
    const editResults = await Promise.allSettled([saveBudget(db, a, { ...budget, expectedVersion: 2, amountMinor: "120000" }), saveBudget(db, a, { ...budget, expectedVersion: 2, amountMinor: "140000" })]); assert.equal(editResults.filter(r => r.status === "fulfilled").length, 1);
  } finally {
    for (const owner of [a, b]) {
      for (const table of [schema.financeEvents, schema.financeTransactions, schema.financeTransfers, schema.financeBudgets, schema.financeRecurrenceRules, schema.financeCategories, schema.financeAccounts]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(schema.user).where(eq(schema.user.id, owner));
    } await client.end();
  }
});

test("monthly plan: atomic imports, CSV round trip, concurrent edits and owner isolation without ledger effects", async () => {
  const { createPlanLine, editPlanLine, removeEmptyLine, savePlanValue, readPlan, createImportPreview, readImportPreview, applyImport, rowsForExport } = await import("../../src/features/finance/plan/repository");
  const { parsePlanCsv, exportPlanCsv } = await import("../../src/features/finance/plan/domain");
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), lineId = randomUUID();
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a,b].map(id => ({ id, name: "Plan test", email: `${id}@example.com`, emailVerified: true })));
    await createPlanLine(db, a, { id: lineId, name: "Aluguel de teste", groupName: "Moradia", kind: "expense" });
    const value = { lineId, month: "2026-12", expectedVersion: 0, amountMinor: "100001", dueOn: "2026-12-05", paid: false };
    await savePlanValue(db, a, value);
    await assert.rejects(savePlanValue(db, b, value));
    assert.equal((await readPlan(db, b)).lines.length, 0);
    const rows = rowsForExport(await readPlan(db, a)); assert.deepEqual(parsePlanCsv(exportPlanCsv(rows)), rows);
    const run = await createImportPreview(db, a, [{ ...rows[0], amountMinor: "150001" }, { ...rows[0], key: "salary", name: "Receita teste", groupName: "", kind: "income", amountMinor: "200000", expectedVersion: 0 }]);
    assert.equal(await readImportPreview(db, b, run), null); await assert.rejects(applyImport(db, b, run));
    assert.equal((await readImportPreview(db, a, run))?.updated, 1);
    await savePlanValue(db, a, { ...value, amountMinor: "120001", expectedVersion: 1 });
    await assert.rejects(applyImport(db, a, run));
    assert.equal((await readPlan(db, a)).lines.length, 1, "failed import creates no partial line");
    const latest = rowsForExport(await readPlan(db, a)), retry = await createImportPreview(db, a, [{ ...latest[0], amountMinor: "150001", paid: true }, { ...latest[0], key: "salary", name: "Receita teste", groupName: "", kind: "income", amountMinor: "200000", expectedVersion: 0 }]);
    await Promise.all([applyImport(db, a, retry), applyImport(db, a, retry)]);
    let data = await readPlan(db, a); assert.equal(data.values.length, 2); assert.equal(data.lines.length, 2);
    assert.equal(data.values.find(v => v.lineId === lineId)?.amountMinor, "150001"); assert.equal(data.values.find(v => v.lineId === lineId)?.paid, true);
    assert.equal((await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.userId, a))).length, 0);
    const noop = await createImportPreview(db, a, rowsForExport(data)); await applyImport(db, a, noop); assert.equal((await readPlan(db, a)).values.find(v => v.lineId === lineId)?.version, 3);
    await assert.rejects(removeEmptyLine(db, a, lineId));
    await editPlanLine(db, a, { id: lineId, name: "Moradia atualizada", groupName: "Fixos", kind: "expense", previousName: "Aluguel de teste", previousGroupName: "Moradia" });
    await assert.rejects(editPlanLine(db, b, { id: lineId, name: "Inválido", groupName: "", kind: "expense", previousName: "Moradia atualizada", previousGroupName: "Fixos" }));
    await assert.rejects(editPlanLine(db, a, { id: lineId, name: "Versão antiga", groupName: "", kind: "expense", previousName: "Aluguel de teste", previousGroupName: "Moradia" }));
    const concurrent = await Promise.allSettled([savePlanValue(db, a, { ...value, amountMinor: "1", expectedVersion: 3 }), savePlanValue(db, a, { ...value, amountMinor: "2", expectedVersion: 3 })]); assert.equal(concurrent.filter(r => r.status === "fulfilled").length, 1);
    await savePlanValue(db, a, { ...value, expectedVersion: 4, amountMinor: null, dueOn: null, paid: false });
    data = await readPlan(db, a); assert.equal(data.values.find(v => v.lineId === lineId)?.amountMinor, null); assert.equal(data.lines.length, 2);
    await assert.rejects(db.insert(schema.financePlanValues).values({ id: randomUUID(), userId: b, lineId, month: "2026-12-01", amountMinor: "1" }));
    await removeEmptyLine(db, a, lineId); assert.equal((await readPlan(db, a)).lines.length, 1);
  } finally {
    for (const owner of [a,b]) { for (const table of [schema.financePlanImports,schema.financePlanValues,schema.financePlanLines]) await db.delete(table).where(eq(table.userId, owner)); await db.delete(schema.user).where(eq(schema.user.id, owner)); }
    await client.end();
  }
});

test("Sheets: isolated OAuth, ambiguous exports, source rereads and disconnect fences", async () => {
  const { sheetsConnection } = await import("../../src/features/sheets/connection");
  const { FILE_SCOPE } = await import("../../src/features/sheets/domain");
  const { selectFile, getBinding, exportCopy, prepareSheetPreview, applySheetPreview } = await import("../../src/features/sheets/service");
  const { createPlanLine, savePlanValue, readPlan, readImportPreview, applyImport } = await import("../../src/features/finance/plan/repository");
  const { credentialContext, unseal } = await import("../../src/features/calendar/crypto");
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost","127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema, mode: "default" });
  const a = randomUUID(), b = randomUUID(), sessionId = randomUUID(), lineId = randomUUID(), fileId = "file_1234567890";
  const config = { BETTER_AUTH_URL: "https://personal.example", BETTER_AUTH_SECRET: "sheets-secret".repeat(5), GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret" };
  const email = `${a}@example.com`; let state = "", refreshes = 0;
  const provider = {
    async authorize(_config: typeof config, value: string) { state = value; return "https://accounts.google.com/o/oauth2/auth"; },
    async exchange() { return { accessToken: "sheets-access-plaintext", refreshToken: "sheets-refresh-plaintext", expiresIn: 3600, scopes: [FILE_SCOPE], subject: "sheets-owner", email, emailVerified: true }; },
    async refresh() { refreshes++; await new Promise(r => setTimeout(r,20)); return { accessToken: "refreshed", expiresIn: 3600, scopes: [FILE_SCOPE] }; },
  };
  const tabs = new Map<number, { title: string; matrix: string[][] }>([[7, { title: "Original", matrix: [["Original preserved"]] }]]); let writes = 0, ambiguous = true;
  const transport: typeof fetch = async (input, options) => {
    const target = new URL(String(input));
    if (options?.method === "POST") {
      writes++; const body = JSON.parse(String(options.body)), properties = body.requests[0].addSheet.properties;
      assert.ok(!tabs.has(properties.sheetId));
      tabs.set(properties.sheetId, { title: properties.title, matrix: body.requests[1].updateCells.rows.map((r: { values: { userEnteredValue: { stringValue: string } }[] }) => r.values.map(c => c.userEnteredValue.stringValue)) });
      if (ambiguous) { ambiguous = false; throw new Error("timeout after remote commit"); } return Response.json({});
    }
    const range = target.searchParams.get("ranges");
    if (range) {
      const selected = [...tabs].find(([,t]) => range.startsWith(`'${t.title.replaceAll("'","''")}'!`)); assert.ok(selected);
      return Response.json({ sheets: [{ properties: { sheetId: selected[0], title: selected[1].title }, data: [{ rowData: selected[1].matrix.map(row => ({ values: row.map(v => ({ effectiveValue: { stringValue: v } })) })) }] }] });
    }
    return Response.json({ spreadsheetId: fileId, properties: { title: "Finance test" }, sheets: [...tabs].map(([sheetId,t]) => ({ properties: { sheetId, title: t.title, gridProperties: { rowCount: 1200, columnCount: 9 } } })) });
  };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(schema.user).values([a,b].map(id => ({ id, name: "Sheets test", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(schema.account).values({ id: randomUUID(), userId: a, providerId: "google", accountId: "sheets-owner" });
    await db.insert(schema.session).values({ id: sessionId, userId: a, token: randomUUID(), expiresAt: new Date(Date.now()+3600000) });
    await sheetsConnection.beginAuthorization(db, config, a, sessionId, email, provider);
    await assert.rejects(sheetsConnection.finishAuthorization(db, config, a, randomUUID(), email, new URLSearchParams({ state, code: "code" }), provider));
    assert.equal(await sheetsConnection.finishAuthorization(db, config, a, sessionId, email, new URLSearchParams({ state, code: "code" }), provider), "connected");
    await assert.rejects(sheetsConnection.finishAuthorization(db, config, a, sessionId, email, new URLSearchParams({ state, code: "code" }), provider));
    let [row] = await db.select().from(schema.googleSheetsConnections).where(eq(schema.googleSheetsConnections.userId, a));
    assert.ok(!row.accessToken!.includes("plaintext")); assert.throws(() => unseal(config.BETTER_AUTH_SECRET, credentialContext(a,row.id,row.generation,"access"),row.accessToken!));
    await sheetsConnection.invalidateAccess(db, a, row.generation);
    await Promise.all([sheetsConnection.token(db,config,a,provider),sheetsConnection.token(db,config,a,provider)]); assert.equal(refreshes,1);
    assert.equal((await db.select().from(schema.googleConnections).where(eq(schema.googleConnections.userId,a))).length,0);
    await assert.rejects(selectFile(db,config,b,fileId,0,transport));
    await selectFile(db,config,a,fileId,row.version,transport);
    await createPlanLine(db,a,{id:lineId,name:"Despesa de teste",groupName:"",kind:"expense"});
    await savePlanValue(db,a,{lineId,month:"2026-12",expectedVersion:0,amountMinor:"60000",dueOn:"2026-12-05",paid:false});
    const requestId = randomUUID(); let status = await sheetsConnection.connectionStatus(db,a);
    await assert.rejects(exportCopy(db,config,a,requestId,status.version,"2026-12",transport)); assert.equal(writes,1);
    const pending = await getBinding(db,a); assert.equal(pending?.exportIntent?.complete,false);
    await exportCopy(db,config,a,requestId,status.version,"2026-12",transport); assert.equal(writes,1);
    await exportCopy(db,config,a,requestId,status.version,"2026-12",transport); assert.equal(writes,1);
    const binding = await getBinding(db,a); const remote = tabs.get(binding!.sheetId!)!;
    assert.deepEqual(tabs.get(7)?.matrix,[["Original preserved"]]); remote.matrix[1][5]="700,00";
    let preview = await prepareSheetPreview(db,config,a,transport); assert.equal(await readImportPreview(db,b,preview),null); await assert.rejects(applyImport(db,a,preview));
    remote.matrix[1][5]="800,00"; await assert.rejects(applySheetPreview(db,config,a,preview,transport));
    assert.equal((await readPlan(db,a)).values[0].amountMinor,"60000");
    preview = await prepareSheetPreview(db,config,a,transport); await savePlanValue(db,a,{lineId,month:"2026-12",expectedVersion:1,amountMinor:"65000",dueOn:"2026-12-05",paid:false});
    await assert.rejects(applySheetPreview(db,config,a,preview,transport));
    status = await sheetsConnection.connectionStatus(db,a); await exportCopy(db,config,a,randomUUID(),status.version,"2026-12",transport); assert.equal(writes,2);
    const second = await getBinding(db,a); tabs.get(second!.sheetId!)!.matrix[1][5]="900,00";
    preview = await prepareSheetPreview(db,config,a,transport); await applySheetPreview(db,config,a,preview,transport);
    assert.equal((await readPlan(db,a)).values[0].amountMinor,"90000");
    preview = await prepareSheetPreview(db,config,a,transport); const before = await readImportPreview(db,a,preview);
    await sheetsConnection.disconnect(db,a); assert.equal(await getBinding(db,a),undefined);
    await assert.rejects(applyImport(db,a,preview,before!.source!)); await assert.rejects(applySheetPreview(db,config,a,preview,transport));
    assert.equal((await sheetsConnection.connectionStatus(db,a)).state,"disconnected");
    assert.deepEqual(tabs.get(7)?.matrix,[["Original preserved"]]);
    [row] = await db.select().from(schema.googleSheetsConnections).where(eq(schema.googleSheetsConnections.userId,a)); assert.equal(row.accessToken,null);assert.equal(row.refreshToken,null);
  } finally {
    for(const owner of [a,b]) {for(const table of [schema.financePlanImports,schema.financePlanValues,schema.financePlanLines]) await db.delete(table).where(eq(table.userId,owner));await db.delete(schema.user).where(eq(schema.user.id,owner));} await client.end();
  }
});

test("original sheet: private source read and disconnect during request never creates financial records",async()=>{
  const {originalSheetView}=await import("../../src/features/sheets/service");const {sheetsConnection}=await import("../../src/features/sheets/connection");const {FILE_SCOPE}=await import("../../src/features/sheets/domain");const {seal,credentialContext}=await import("../../src/features/calendar/crypto");
  const url=new URL(process.env.DATABASE_URL||'http://invalid');assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname.endsWith('_test'));
  const client=mysql.createPool({uri:url.toString(),timezone:'Z',connectionLimit:4}),db=drizzle({client,schema,mode:'default'}),a=randomUUID(),b=randomUUID(),id=randomUUID(),file='original_isolation_test';
  const config={BETTER_AUTH_URL:'https://personal.example',BETTER_AUTH_SECRET:'source-secret'.repeat(5),GOOGLE_CLIENT_ID:'client',GOOGLE_CLIENT_SECRET:'secret'};let release:(()=>void)|undefined,entered:(()=>void)|undefined,waiting=false;
  const gate=new Promise<void>(resolve=>{release=resolve}),started=new Promise<void>(resolve=>{entered=resolve});
  const transport:typeof fetch=async(input,options)=>{assert.equal(options?.method,'GET');if(!new URL(String(input)).searchParams.has('ranges'))return Response.json({spreadsheetId:file,properties:{title:'Original test'},sheets:[{properties:{sheetId:7,title:'Principal',gridProperties:{rowCount:100,columnCount:10}}}]});if(waiting){entered!();await gate;}return Response.json({sheets:[{properties:{sheetId:7,title:'Principal'},data:[{rowData:[{values:[{formattedValue:'Item'},{formattedValue:'Mês'}]},{values:[{formattedValue:'Total calculado'},{formattedValue:'R$ 123,45',effectiveValue:{numberValue:123.45}}]}]}]}]});};
  try{
    await migrate(db,{migrationsFolder:'db/migrations'});await db.insert(schema.user).values([a,b].map(id=>({id,name:'Source isolation',email:`${id}@example.com`,emailVerified:true})));
    await db.insert(schema.googleSheetsConnections).values({id,userId:a,state:'active',generation:1,version:1,scopes:[FILE_SCOPE],accessToken:seal(config.BETTER_AUTH_SECRET,credentialContext(a,id,1,'sheets:access'),'test-token'),expiresAt:new Date(Date.now()+3600000)});
    await db.insert(schema.googleSheetBindings).values({userId:a,spreadsheetId:file,title:'Original test',sheetId:7,sheetTitle:'Principal'});
    const view=await originalSheetView(db,config,a,transport);assert.equal(view.rows[1].cells[1].text,'R$ 123,45');await assert.rejects(originalSheetView(db,config,b,transport));
    assert.equal((await db.select().from(schema.financePlanValues).where(eq(schema.financePlanValues.userId,a))).length,0);assert.equal((await db.select().from(schema.financeTransactions).where(eq(schema.financeTransactions.userId,a))).length,0);
    waiting=true;const pending=originalSheetView(db,config,a,transport);await started;await sheetsConnection.disconnect(db,a);release!();await assert.rejects(pending);
  }finally{release?.();for(const owner of [a,b])await db.delete(schema.user).where(eq(schema.user.id,owner));await client.end();}
});
