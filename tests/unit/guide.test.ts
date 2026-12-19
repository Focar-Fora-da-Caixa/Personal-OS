import test from "node:test";
import assert from "node:assert/strict";
import { DateTime } from "luxon";
import { guideDefaults, guidePeriods, resolveGuide, weeklyDue, prepareInput, settingsInput, type Checkpoint } from "../../src/features/guide/domain";
const timezone = "America/Sao_Paulo", settings = guideDefaults(1), now = new Date("2026-12-14T12:00:00Z");
const row = (kind: "day" | "week" | "close", patch: Partial<Checkpoint> = {}): Checkpoint => ({ id: "checkpoint", kind, startsOn: "2026-12-14", state: "confirmed", snoozedUntil: null, planId: kind, rest: false, version: 1, ...patch });
function snapshot(patch: Partial<Parameters<typeof resolveGuide>[0]> = {}) {
  const clock = patch.now ?? now;
  return resolveGuide({ now: clock, timezone, settings, periods: guidePeriods(clock, timezone, 1, settings), steps: [], dayPlan: { id: "day", meaningful: true }, weekPlan: { id: "week", meaningful: true }, closed: false, plannedCount: 3, pendingTasks: 2, pendingHabits: 1, currentBlock: null, ...patch });
}
test("existing planning is not confirmation; planning transitions require the same owned plan", () => {
  const initial = snapshot(); assert.equal(initial.stages[0].state, "warning"); assert.equal(initial.stages[1].state, "warning");
  const prepared = snapshot({ steps: [row("day"), row("week")] }); assert.equal(prepared.stages[0].state, "success"); assert.equal(prepared.stages[1].state, "success"); assert.equal(prepared.next?.kind, "execution");
  assert.equal(snapshot({ steps: [row("day", { planId: "removed" })] }).stages[1].state, "warning");
  assert.equal(snapshot({ steps: [row("day")], dayPlan: { id: "day", meaningful: false } }).stages[1].state, "warning");
  assert.equal(snapshot({ steps: [row("day", { rest: true })], dayPlan: { id: "day", meaningful: false } }).stages[1].state, "success");
});
test("future steps are neutral and the evening prioritizes closing instead of retroactive preparation", () => {
  const early = snapshot({ now: new Date("2026-12-14T08:00:00Z"), steps: [row("week")] }); assert.equal(early.stages[1].state, "neutral"); assert.equal(early.next, null);
  const evening = snapshot({ now: new Date("2026-12-15T00:00:00Z") }); assert.equal(evening.next?.kind, "close"); assert.equal(evening.stages[1].actionable, false); assert.equal(evening.stages[1].state, "neutral");
});
test("snooze expires, skipping stays neutral for its period, and neither becomes completion", () => {
  const snoozed = row("week", { state: "snoozed", snoozedUntil: new Date(now.getTime() + 3600000) });
  assert.equal(snapshot({ steps: [snoozed] }).next?.kind, "day"); assert.equal(snapshot({ steps: [snoozed] }).stages[0].state, "neutral");
  assert.equal(snapshot({ now: new Date(now.getTime() + 3600001), steps: [snoozed] }).next?.kind, "week");
  assert.equal(snapshot({ steps: [row("week", { state: "skipped" })] }).stages[0].state, "neutral");
  assert.equal(snapshot({ steps: [row("week", { state: "skipped", startsOn: "2026-12-07" })] }).next?.kind, "week");
});
test("a real daily closure advances to tomorrow, and a prepared tomorrow is not asked again", () => {
  const closed = snapshot({ closed: true, steps: [row("week")] }); assert.equal(closed.next?.title, "Preparar amanhã"); assert.match(closed.next!.href, /2026-12-15/); assert.equal(closed.stages[3].state, "success");
  assert.equal(snapshot({ closed: true, tomorrowReady: true, steps: [row("week")] }).next, null);
});
test("weekly preparation switches to the upcoming week only at the selected local moment", () => {
  const before = guidePeriods(new Date("2026-12-20T20:59:59Z"), timezone, 1, settings), after = guidePeriods(new Date("2026-12-20T21:00:00Z"), timezone, 1, settings);
  assert.equal(before.week, "2026-12-14"); assert.equal(after.week, "2026-12-21");
  assert.equal(weeklyDue("2026-12-21", settings, timezone).toISODate(), "2026-12-20");
  assert.equal(weeklyDue("2026-12-21", { ...settings, weekDay: 1 }, timezone).toISODate(), "2026-12-21");
  const sunday = guideDefaults(0); assert.equal(sunday.weekDay, 6); assert.equal(weeklyDue("2026-12-20", sunday, timezone).toISODate(), "2026-12-19");
});
test("dates follow the account timezone, including DST day boundaries", () => {
  assert.equal(guidePeriods(new Date("2026-12-15T01:00:00Z"), timezone, 1, settings).today, "2026-12-14");
  const zone = "America/New_York", spring = guidePeriods(new Date("2027-03-14T11:00:00Z"), zone, 0, guideDefaults(0));
  assert.equal(spring.dayDue.hour, 7); assert.equal(spring.dayDue.offset, -240);
  assert.equal(DateTime.fromISO(spring.today, { zone }).isValid, true);
});
test("preparation requires deliberate review and a focus, priority or intentional rest", () => {
  const input = { kind: "day", startsOn: "2026-12-14", expectedVersion: 0, planVersion: 0, notes: "", priorities: [""], rest: false, agendaReviewed: "yes", tasksReviewed: "yes" };
  assert.equal(prepareInput.safeParse(input).success, false);
  assert.equal(prepareInput.safeParse({ ...input, rest: true }).success, true);
  assert.equal(prepareInput.safeParse({ ...input, notes: "Cuidar de mim" }).success, true);
  assert.equal(prepareInput.safeParse({ ...input, rest: true, agendaReviewed: "no" }).success, false);
  assert.equal(settingsInput.safeParse({ ...settings, expectedVersion: 0, dayTime: "21:00", closingTime: "07:00" }).success, false);
});

test("deferring preparation still offers actual tasks without marking preparation complete", () => {
  const guide = snapshot({ steps: [row("day", { state: "skipped" }), row("week", { state: "skipped" })] });
  assert.equal(guide.next?.kind, "execution"); assert.equal(guide.stages[1].state, "neutral");
});
