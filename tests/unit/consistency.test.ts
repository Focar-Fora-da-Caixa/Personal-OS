import assert from "node:assert/strict";
import test from "node:test";
import { buildConsistency, type ConsistencySchedule } from "../../src/features/consistency/domain";
const today = "2026-12-06";
const rule = (patch: Partial<ConsistencySchedule> = {}): ConsistencySchedule => ({ id: "daily", habitId: "habit", effectiveFrom: "2026-11-29", effectiveUntil: null, frequency: "daily", weekdays: [], weekStartsOn: 1, target: "1", archivedOn: null, ...patch });
const base = { today, weekStartsOn: 1, activeDates: [], plannedTaskDates: [], schedules: [], pauses: [], logs: [] };

test("consistency separates activity, rest, today and future, preserving accumulated achievements", () => {
  const value = buildConsistency({ ...base, activeDates: ["2026-12-01", "2026-12-01", "2026-12-06", "2026-12-07", "2025-01-01"], today: "2026-12-03" });
  assert.equal(value.totalActive, 2); assert.equal(value.weekActive, 1); assert.equal(value.recent, 1);
  assert.equal(value.days[4].future, true); assert.equal(value.days[3].today, true); assert.equal(value.days[1].planned, false); assert.equal(value.rate, null);
  const milestones = buildConsistency({ ...base, activeDates: ["2024-01-01", "2024-01-03", "2026-12-01"] });
  assert.equal(milestones.milestones[0].reached, true); assert.equal(milestones.recent, 1);
});

test("daily rates exclude today, pauses, unscheduled weekdays and days after archive", () => {
  const schedules = [rule()], pauses = [{ habitId: "habit", startsOn: "2026-12-02", endsOn: "2026-12-02" }];
  const value = buildConsistency({ ...base, schedules, pauses, logs: [{ scheduleId: "daily", date: "2026-11-29", quantity: "1", state: "completed" }, { scheduleId: "daily", date: today, quantity: "1", state: "completed" }] });
  assert.equal(value.expected, 6); assert.equal(value.completed, 1); assert.equal(value.rate, 17);
  const weekdays = buildConsistency({ ...base, schedules: [rule({ frequency: "weekdays", weekdays: [1, 3], archivedOn: "2026-12-02" })] });
  assert.equal(weekdays.expected, 1); assert.equal(weekdays.rate, null);
});

test("weekly/monthly targets close once, include all source days, and neutralize paused periods", () => {
  const weekly = rule({ id: "weekly", frequency: "weekly", effectiveFrom: "2026-11-01", target: "3" });
  const monthly = rule({ id: "monthly", habitId: "monthly", frequency: "monthly", effectiveFrom: "2026-11-01", target: "10" });
  const value = buildConsistency({ ...base, schedules: [monthly], logs: [{ scheduleId: "monthly", date: "2026-11-01", quantity: "10", state: "completed" }] });
  assert.equal(value.expected, 1); assert.equal(value.completed, 1); assert.equal(value.rate, null);
  const paused = buildConsistency({ ...base, schedules: [monthly], pauses: [{ habitId: "monthly", startsOn: "2026-11-02", endsOn: "2026-11-02" }] });
  assert.equal(paused.expected, 0);
  const currentOnly = buildConsistency({ ...base, schedules: [{ ...weekly, effectiveFrom: "2026-11-02" }], today: "2026-11-05" });
  assert.equal(currentOnly.expected, 0);
  const weeklyTotals = buildConsistency({ ...base, schedules: [weekly], logs: [{ scheduleId: "weekly", date: "2026-11-23", quantity: "1.5", state: "partial" }, { scheduleId: "weekly", date: "2026-11-24", quantity: "1.5", state: "partial" }] });
  assert.equal(weeklyTotals.completed, 1); assert.equal(weeklyTotals.expected, 4);
});

test("a changed rule uses its own log quantities and preserves the old target", () => {
  const schedules = [rule({ effectiveUntil: "2026-12-01" }), rule({ id: "new", effectiveFrom: "2026-12-02", target: "8" })];
  const value = buildConsistency({ ...base, schedules, logs: [{ scheduleId: "daily", date: "2026-12-01", quantity: "1", state: "completed" }, { scheduleId: "new", date: "2026-12-02", quantity: "4", state: "partial" }, { scheduleId: "new", date: "2026-12-03", quantity: "8", state: "skipped" }] });
  assert.equal(value.expected, 7); assert.equal(value.completed, 1);
});
