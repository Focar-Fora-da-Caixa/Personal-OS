import { test } from "node:test";
import assert from "node:assert/strict";
import { habitRecordingMode, validateHabitRecording } from "../../src/features/daily/habit-recording";
import { calendarDayWindow } from "../../src/features/calendar/domain";

test("habit mode preserves quantities and allows an explicit count of one", () => {
  assert.equal(habitRecordingMode({ target: "1.000000", unit: "vez" }), "check");
  assert.equal(habitRecordingMode({ target: "8", unit: "copos" }), "count");
  assert.equal(habitRecordingMode({ target: "1", unit: "vez", recordingMode: "count" }), "count");
  for (const frequency of ["daily", "weekdays", "weekly", "monthly"]) validateHabitRecording({ target: "1", unit: "vez", recordingMode: "check", frequency });
  validateHabitRecording({ target: "7", unit: "vez", recordingMode: "check", frequency: "weekly" });
  validateHabitRecording({ target: "31", unit: "vez", recordingMode: "check", frequency: "monthly" });
  for (const [frequency, target, unit] of [["daily", "2", "vez"], ["weekly", "8", "vez"], ["monthly", "32", "vez"], ["weekly", "1.5", "vez"], ["daily", "1", "copos"]]) assert.throws(() => validateHabitRecording({ recordingMode: "check", frequency, target, unit }));
});

test("Home day interval respects daylight saving rather than assuming 24 hours", () => {
  const day = calendarDayWindow("2026-03-08", "America/New_York");
  assert.equal(Date.parse(day.timeMax) - Date.parse(day.timeMin), 23 * 3600000);
  assert.deepEqual(day.days, ["2026-03-08"]);
});
