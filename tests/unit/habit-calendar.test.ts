import assert from "node:assert/strict";
import test from "node:test";
import { habitCalendarDay, type HabitCalendarData } from "../../src/features/habits/calendar";
const timestamp = new Date("2026-01-01T00:00:00Z");
function fixture(): HabitCalendarData {
  return { habit: { id: "habit", userId: "owner", areaId: "area", name: "Rotina", startedOn: "2026-01-01", archivedAt: null, version: 1, createdAt: timestamp, updatedAt: timestamp }, schedules: [{ id: "rule", userId: "owner", habitId: "habit", recordingMode: "count", effectiveFrom: "2026-01-01", effectiveUntil: null, frequency: "daily", weekStartsOn: 1, weekdays: [], timezone: "America/Sao_Paulo", target: "1", unit: "vez", createdAt: timestamp, updatedAt: timestamp }], pauses: [], logs: [] };
}
function log(data: HabitCalendarData, date: string, quantity: string, rule = "rule") {
  data.logs.push({ id: date, userId: "owner", habitId: "habit", scheduleId: rule, date, quantity, state: "partial", version: 1, createdAt: timestamp, updatedAt: timestamp });
}
test("habit calendar: blank days, partial/complete precision, future and weekday rules", () => {
  const d = fixture();
  assert.equal(habitCalendarDay(d, "2026-12-01", "2026-12-08").state, "empty");
  log(d, "2026-12-01", "0.999999");
  assert.equal(habitCalendarDay(d, "2026-12-01", "2026-12-08").state, "partial");
  log(d, "2026-12-02", "1");
  assert.equal(habitCalendarDay(d, "2026-12-02", "2026-12-08").state, "completed");
  assert.equal(habitCalendarDay(d, "2026-12-09", "2026-12-08").editable, false);
  assert.equal(habitCalendarDay(d, "2026-12-09", "2026-12-08").state, "future");
  d.schedules[0].frequency = "weekdays"; d.schedules[0].weekdays = [1];
  assert.equal(habitCalendarDay(d, "2026-12-08", "2026-12-08").state, "rest");
  assert.equal(habitCalendarDay(d, "2025-12-31", "2026-12-08").editable, false);
  assert.throws(() => habitCalendarDay(d, "2026-02-30", "2026-12-08"));
});
test("habit calendar: grouped contributions never imply daily completion or include later logs", () => {
  const d = fixture(); d.schedules[0].frequency = "weekly"; d.schedules[0].target = "3";
  log(d, "2026-11-30", "1"); log(d, "2026-12-01", "1"); log(d, "2026-12-02", "1");
  const day = habitCalendarDay(d, "2026-12-01", "2026-12-08");
  assert.equal(day.state, "recorded"); assert.equal(day.period?.total, "2"); assert.equal(day.period?.completed, false);
  assert.equal(day.period?.startsOn, "2026-11-30");
  assert.equal(habitCalendarDay(d, "2026-12-02", "2026-12-08").period?.completed, true);
  assert.equal(habitCalendarDay(d, "2026-12-03", "2026-12-08").state, "empty");
});
test("habit calendar: rule versions, pauses, archive and leap month preserve evidence", () => {
  const d = fixture(); d.schedules[0].effectiveUntil = "2026-12-03";
  d.schedules.push({ ...d.schedules[0], id: "next", effectiveFrom: "2026-12-04", effectiveUntil: null, target: "4", unit: "copos", frequency: "monthly" });
  log(d, "2026-12-02", "1"); log(d, "2026-12-04", "2", "next");
  assert.equal(habitCalendarDay(d, "2026-12-02", "2026-12-08").schedule?.unit, "vez");
  const next = habitCalendarDay(d, "2026-12-04", "2026-12-08");
  assert.equal(next.period?.total, "2"); assert.equal(next.period?.startsOn, "2026-12-04");
  d.pauses.push({ id: "pause", userId: "owner", habitId: "habit", startsOn: "2026-12-04", endsOn: "2026-12-06", reason: null, createdAt: timestamp, updatedAt: timestamp });
  assert.equal(habitCalendarDay(d, "2026-12-05", "2026-12-08").state, "paused");
  assert.equal(habitCalendarDay(d, "2026-12-04", "2026-12-08").state, "recorded");
  assert.equal(habitCalendarDay(d, "2026-12-04", "2026-12-08").editable, false);
  d.habit.archivedAt = timestamp;
  assert.equal(habitCalendarDay(d, "2026-12-02", "2026-12-08").state, "completed");
  assert.equal(habitCalendarDay(d, "2026-12-02", "2026-12-08").editable, false);
  d.schedules = [{ ...d.schedules[0], effectiveFrom: "2028-02-01", effectiveUntil: null, frequency: "monthly" }];
  assert.equal(habitCalendarDay(d, "2028-02-29", "2028-03-01").period?.endsOn, "2028-02-29");
});
