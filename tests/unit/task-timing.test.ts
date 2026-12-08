import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { taskInput } from "../../src/features/daily/domain";
import { durationLabel, resolveTaskTiming, taskTimeRange, taskWorkload } from "../../src/features/daily/task-timing";
import { taskAgenda, type TaskAgendaRecord } from "../../src/features/calendar/task-agenda";
import { calendarDayWindow, calendarWindow } from "../../src/features/calendar/domain";
const base = { id: randomUUID(), expectedVersion: 1, title: "Tarefa", description: "", scheduledDate: "2026-12-07", status: "todo" };
test("task timing: omitted fields preserve legacy forms; empty fields explicitly clear", () => {
  const missing = taskInput.parse(base); assert.equal(missing.scheduledTime, undefined); assert.equal(missing.durationMinutes, undefined);
  const empty = taskInput.parse({ ...base, scheduledTime: "", durationMinutes: "" }); assert.equal(empty.scheduledTime, null); assert.equal(empty.durationMinutes, null);
  const timing = { scheduledTime: "09:00", durationMinutes: 45 };
  assert.deepEqual(resolveTaskTiming(base.scheduledDate, missing, timing), timing);
  assert.deepEqual(resolveTaskTiming(null, {}, timing), { scheduledTime: null, durationMinutes: 45 });
  assert.deepEqual(resolveTaskTiming(null, { scheduledTime: null, durationMinutes: 30 }), { scheduledTime: null, durationMinutes: 30 });
});
test("task timing: clock/date/duration consistency and integer estimate limits", () => {
  for (const scheduledTime of ["9:00", "24:00", "12:60", "09:00:00"]) assert.equal(taskInput.safeParse({ ...base, scheduledTime }).success, false);
  for (const durationMinutes of ["0", "1.5", "1441", "-1", "NaN"]) assert.equal(taskInput.safeParse({ ...base, durationMinutes }).success, false);
  assert.throws(() => resolveTaskTiming(null, { scheduledTime: "09:00", durationMinutes: 30 }));
  assert.throws(() => resolveTaskTiming(base.scheduledDate, { scheduledTime: "09:00", durationMinutes: null }));
  assert.deepEqual(resolveTaskTiming(null, { durationMinutes: 1440 }), { scheduledTime: null, durationMinutes: 1440 });
});
test("task timing: midnight, elapsed minutes and nonexistent/ambiguous DST hours", () => {
  const night = taskTimeRange("2026-12-07", { scheduledTime: "23:30", durationMinutes: 90 }, "America/Sao_Paulo")!;
  assert.equal(night.end.toISODate(), "2026-12-08"); assert.equal(night.end.toFormat("HH:mm"), "01:00");
  for (const [date, time] of [["2026-03-08", "02:30"], ["2026-11-01", "01:30"]]) assert.throws(() => taskTimeRange(date, { scheduledTime: time, durationMinutes: 30 }, "America/New_York"));
  const spring = taskTimeRange("2026-03-08", { scheduledTime: "01:30", durationMinutes: 60 }, "America/New_York")!;
  assert.equal(spring.end.toFormat("HH:mm"), "03:30"); assert.equal(spring.end.toMillis() - spring.start.toMillis(), 3600000);
});
test("task calendar: original identity, carryover, completed tasks and excluded records", () => {
  const task: TaskAgendaRecord = { id: randomUUID(), title: "Bloco noturno", status: "todo", scheduledDate: "2026-12-07", scheduledTime: "23:30", durationMinutes: 90, archivedAt: null };
  const window = calendarDayWindow("2026-12-08", "America/Sao_Paulo"), result = taskAgenda([task], window);
  assert.equal(result.events.length, 1); assert.equal(result.events[0].task?.id, task.id); assert.equal(result.events[0].editHref, "/tasks/" + task.id); assert.deepEqual(result.events[0].days, ["2026-12-08"]);
  assert.equal(taskAgenda([{ ...task, status: "done" }], window).events[0].task?.status, "done");
  for (const patch of [{ status: "canceled" }, { archivedAt: new Date() }, { scheduledTime: null }, { scheduledDate: null }]) assert.equal(taskAgenda([{ ...task, ...patch }], window).events.length, 0);
  assert.equal(taskAgenda([task], calendarDayWindow("2026-12-09", window.timezone)).events.length, 0);
});
test("task calendar: invalid current-zone schedules are explicit and only affect the displayed interval", () => {
  const task: TaskAgendaRecord = { id: randomUUID(), title: "Horário a revisar", status: "todo", scheduledDate: "2026-03-08", scheduledTime: "02:30", durationMinutes: 30, archivedAt: null };
  const result = taskAgenda([task], calendarWindow("2026-03-08", "America/New_York", 0));
  assert.equal(result.events.length, 0); assert.match(result.error, /fuso atual/);
  assert.equal(taskAgenda([task], calendarDayWindow("2026-12-08", "America/New_York")).error, "");
});
test("task workload: estimates are not measured effort and canceled tasks do not count", () => {
  assert.deepEqual(taskWorkload([{ status: "done", durationMinutes: 90 }, { status: "todo", durationMinutes: 30 }, { status: "todo", durationMinutes: null }, { status: "canceled", durationMinutes: 60 }]), { minutes: 120, withoutEstimate: 1 });
  assert.equal(durationLabel(90), "1h 30min"); assert.equal(durationLabel(60), "1h"); assert.equal(durationLabel(45), "45min");
});
