import test from "node:test";
import assert from "node:assert/strict";
import { allowedPushEndpoint, reminderMessages } from "../../src/features/reminders/domain";
import { guideDefaults, guidePeriods, resolveGuide, type Checkpoint } from "../../src/features/guide/domain";
const timezone = "America/Sao_Paulo", settings = guideDefaults(1);
function guide(now: Date, steps: Checkpoint[] = [], closed = false) {
  return resolveGuide({ now, timezone, settings, periods: guidePeriods(now, timezone, 1, settings), steps, dayPlan: null, weekPlan: null, closed, plannedCount: 0, pendingTasks: 0, pendingHabits: 0, currentBlock: null });
}
test("push endpoint allowlist rejects arbitrary, loopback and deceptive hosts", () => {
  for (const url of ["https://fcm.googleapis.com/fcm/send/test", "https://web.push.apple.com/token", "https://updates.push.services.mozilla.com/wpush/v2/token"]) assert.ok(allowedPushEndpoint(url));
  for (const url of ["https://127.0.0.1/a", "https://fcm.googleapis.com.evil.test/a", "http://fcm.googleapis.com/a", "https://evil.test/a", "https://fcm.googleapis.com:444/a", "https://user@fcm.googleapis.com/a", "https://fcm.googleapis.com/a#secret"]) assert.equal(allowedPushEndpoint(url), false);
});
test("reminders use local schedule, bounded window, dedupable slots and snooze", () => {
  const now = new Date("2027-01-04T10:10:00Z");
  const snapshot = guide(now);
  assert.equal(snapshot.schedule.dayTime, "07:00");
  assert.equal(snapshot.stages.find(stage => stage.key === "day")?.remindAt, "2027-01-04T07:00:00.000-03:00");
  const timed = ["07:00", "07:05"].map((scheduledTime, i) => ({ id: String(i), scheduledDate: "2027-01-04", scheduledTime }));
  assert.deepEqual(reminderMessages(snapshot, now, timed, true).map(item => item.category), ["guide", "tasks"]);
  const later = new Date("2027-01-04T10:40:00Z");
  assert.equal(reminderMessages(guide(later), later, timed, true).length, 0);
  const snoozed: Checkpoint = { id: "s", kind: "day", startsOn: "2027-01-04", state: "snoozed", snoozedUntil: new Date("2027-01-04T11:00:00Z"), planId: null, rest: false, version: 1 };
  assert.equal(reminderMessages(guide(now, [snoozed]), now, [], false).length, 0);
  const resumed = new Date("2027-01-04T11:05:00Z");
  assert.equal(reminderMessages(guide(resumed, [snoozed]), resumed, [], false).length, 1);
  assert.equal(reminderMessages(guide(resumed, [{ ...snoozed, state: "skipped" }]), resumed, [], false).length, 0);
  const evening = new Date("2027-01-04T23:05:00Z");
  assert.deepEqual(reminderMessages(guide(evening), evening, [], true).map(item => item.category), ["guide", "habits"]);
  assert.equal(reminderMessages(guide(evening, [], true), evening, [], true).length, 0);
});
