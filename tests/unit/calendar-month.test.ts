import assert from "node:assert/strict";
import test from "node:test";
import { calendarEvent, calendarMonthWindow } from "../../src/features/calendar/domain";
import { listEvents } from "../../src/features/calendar/api";
import { parseExpandedEvents } from "../../src/features/calendar/icloud/ical";

test("monthly calendar: complete weeks, leap years, year boundaries and preferred week start", () => {
  const february = calendarMonthWindow("2026-02-20", "America/Sao_Paulo", 0);
  assert.equal(february.days.length, 28); assert.equal(february.startsOn, "2026-02-01"); assert.equal(february.endsOn, "2026-02-28");
  const leap = calendarMonthWindow("2024-02-29", "America/Sao_Paulo", 1);
  assert.equal(leap.days.length, 35); assert.equal(leap.startsOn, "2024-01-29"); assert.ok(leap.days.includes("2024-02-29"));
  const six = calendarMonthWindow("2026-08-31", "America/Sao_Paulo", 1);
  assert.equal(six.days.length, 42); assert.equal(six.startsOn, "2026-07-27"); assert.equal(six.endsOn, "2026-09-06");
  const december = calendarMonthWindow("2026-12-31", "America/Sao_Paulo", 1);
  assert.equal(december.next, "2027-01-01"); assert.equal(december.previous, "2026-11-01"); assert.equal(december.endsOn, "2027-01-03");
  for (const zone of ["invalid", ""]) assert.throws(() => calendarMonthWindow("2026-12-05", zone, 1));
  assert.throws(() => calendarMonthWindow("not-a-date", "UTC", 1));
  assert.throws(() => calendarMonthWindow("2026-12-05", "UTC", 7));
});

test("monthly calendar: DST, exclusive all-day end and multi-day events", () => {
  const spring = calendarMonthWindow("2026-03-15", "America/New_York", 0);
  assert.equal((Date.parse(spring.timeMax) - Date.parse(spring.timeMin)) / 3600000, spring.days.length * 24 - 1);
  const allDay = calendarEvent({ id: "all", start: { date: "2026-03-07" }, end: { date: "2026-03-10" } }, spring, "test")!;
  assert.deepEqual(allDay.days, ["2026-03-07", "2026-03-08", "2026-03-09"]);
  const midnight = calendarEvent({ id: "night", start: { dateTime: "2026-03-30T23:30:00-04:00" }, end: { dateTime: "2026-03-31T01:00:00-04:00" } }, spring, "test")!;
  assert.deepEqual(midnight.days, ["2026-03-30", "2026-03-31"]);
});

test("monthly calendar: Google and iCloud consume the same bounded interval", async () => {
  const month = calendarMonthWindow("2026-12-05", "America/Sao_Paulo", 1);
  const google = await listEvents("test", "monthly-calendar", month, async input => {
    const url = new URL(String(input));
    assert.equal(url.searchParams.get("timeMin"), month.timeMin); assert.equal(url.searchParams.get("timeMax"), month.timeMax);
    return Response.json({ items: [{ id: "late", summary: "Fim do mês", start: { date: "2026-12-30" }, end: { date: "2026-12-31" } }] });
  });
  assert.deepEqual(google[0].days, ["2026-12-30"]);
  const apple = parseExpandedEvents(["BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:late\r\nDTSTART;VALUE=DATE:20261230\r\nDTEND;VALUE=DATE:20261231\r\nSUMMARY:Fim do mês\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n"], month, "monthly-calendar");
  assert.deepEqual(apple[0].days, google[0].days);
});
