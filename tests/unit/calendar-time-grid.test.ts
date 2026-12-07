import test from "node:test";
import assert from "node:assert/strict";
import { calendarDayWindow, calendarEvent, calendarWindow } from "../../src/features/calendar/domain";
import { placeTimedEvents } from "../../src/features/calendar/time-grid";

const day = "2026-12-05", window = calendarWindow(day, "America/Sao_Paulo", 1);
const event = (id: string, start: string, end: string) => calendarEvent({ id, start: { dateTime: `${day}T${start}:00-03:00` }, end: { dateTime: `${day}T${end}:00-03:00` } }, window, "test")!;
test("time grid: transitive overlaps, reusable lanes and unrelated groups", () => {
  const placed = placeTimedEvents([event("a", "09:00", "10:30"), event("b", "10:00", "11:00"), event("c", "10:30", "12:00"), event("d", "14:00", "15:00")], day);
  assert.deepEqual(placed.map(row => [row.event.title, row.column, row.columns]), [["Sem título", 0, 2], ["Sem título", 1, 2], ["Sem título", 0, 2], ["Sem título", 0, 1]]);
});
test("time grid: minimum touch height participates in collisions; exclusive ends do not collide", () => {
  const placed = placeTimedEvents([event("a", "09:00", "09:05"), event("b", "09:10", "09:15"), event("c", "09:40", "10:00"), event("d", "23:59", "23:59")], day);
  assert.equal(placed[0].columns, 2); assert.equal(placed[1].column, 1); assert.equal(placed[2].columns, 1);
  assert.equal(placed[3].start, 1439); assert.equal(placed[3].visibleEnd, 1469);
});
test("time grid: all-day exclusion, crossing midnight and distinct provider identities", () => {
  const night = calendarEvent({ id: "night", start: { dateTime: "2026-12-05T23:30:00-03:00" }, end: { dateTime: "2026-12-06T01:00:00-03:00" } }, window, "test")!;
  const allDay = calendarEvent({ id: "all", start: { date: day }, end: { date: "2026-12-07" } }, window, "test")!;
  assert.equal(placeTimedEvents([allDay, night], day)[0].end, 1440);
  assert.deepEqual(placeTimedEvents([night], "2026-12-06").map(row => [row.start, row.end]), [[0, 60]]);
  assert.equal(placeTimedEvents([night], "2026-12-07").length, 0);
  const google = event("shared", "10:00", "11:00"), apple = { ...google, key: "icloud:" + google.key };
  assert.equal(placeTimedEvents([google, apple], day).length, 2);
});
test("time grid: repeated DST hour stays finite and retains exact instants", () => {
  const dstDay = "2026-11-01", w = calendarDayWindow(dstDay, "America/New_York");
  const repeated = calendarEvent({ id: "repeat", start: { dateTime: dstDay + "T01:45:00-04:00" }, end: { dateTime: dstDay + "T01:15:00-05:00" } }, w, "test")!;
  const [row] = placeTimedEvents([repeated], dstDay);
  assert.equal(row.start, 105); assert.equal(row.end, 135); assert.equal(row.event.end - row.event.start, 30 * 60000);
  const sameClock = calendarEvent({ id: "same", start: { dateTime: dstDay + "T01:15:00-04:00" }, end: { dateTime: dstDay + "T01:15:00-05:00" } }, w, "test")!;
  assert.equal(placeTimedEvents([sameClock], dstDay)[0].end, 135);
  assert.ok(row.visibleEnd > row.start); assert.equal(placeTimedEvents([], dstDay).length, 0);
});
