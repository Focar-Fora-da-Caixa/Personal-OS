import ICAL from "ical.js";
import { DateTime } from "luxon";
import { calendarEvent, type calendarWindow, type CalendarEvent } from "../domain";

// CalDAV expand delegates recurrence/exceptions to iCloud. Never silently treat a
// non-expanded series as a single event, or register timezones globally per user.
export function parseExpandedEvents(objects: string[], window: ReturnType<typeof calendarWindow>, calendarId: string) {
  const result: CalendarEvent[] = [], keys = new Set<string>(); let count = 0;
  for (const body of objects) {
    const root = new ICAL.Component(ICAL.parse(body));
    if (root.name !== "vcalendar") throw new Error("Invalid calendar data");
    for (const component of root.getAllSubcomponents("vevent")) {
      if (++count > 2000) throw new Error("Too many calendar events");
      if (component.hasProperty("rrule") || component.hasProperty("rdate") || component.hasProperty("exdate")) throw new Error("iCloud did not expand recurrence");
      if (String(component.getFirstPropertyValue("status")).toUpperCase() === "CANCELLED") continue;
      const event = new ICAL.Event(component), start = event.startDate;
      if (!event.uid || !start) throw new Error("Missing event identity");
      const end = event.endDate;
      const point = (time: typeof start) => {
        if (time.isDate) return { date: time.toString() };
        if (time.zone.tzid === "floating") {
          const tzid = component.getFirstProperty("dtstart")?.getParameter("tzid");
          const zone = typeof tzid === "string" ? tzid : window.timezone;
          const converted = DateTime.fromISO(time.toString(), { zone });
          if (!converted.isValid) throw new Error("Unknown event timezone");
          return { dateTime: converted.toUTC().toISO()! };
        }
        return { dateTime: time.toJSDate().toISOString() };
      };
      const item = calendarEvent({ id: JSON.stringify([event.uid, component.getFirstPropertyValue("recurrence-id")?.toString() ?? start.toString()]), summary: event.summary, location: event.location,
        start: point(start), end: point(end) }, window, `icloud:${calendarId}`);
      if (item && item.days.length && !keys.has(item.key)) { keys.add(item.key); result.push(item); }
    }
  }
  return result;
}
