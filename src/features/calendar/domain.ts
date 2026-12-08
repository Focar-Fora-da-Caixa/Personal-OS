import { DateTime } from "luxon";
import { z } from "zod";
import { startOfWeek } from "@/features/planning/domain";

export function calendarWindow(date: string, timezone: string, weekStartsOn: number) {
  const startsOn = startOfWeek(date, weekStartsOn);
  const start = DateTime.fromISO(startsOn, { zone: timezone }).startOf("day"), end = start.plus({ days: 7 });
  if (!start.isValid || !end.isValid) throw new Error("Invalid calendar window");
  return { startsOn, endsOn: end.minus({ days: 1 }).toISODate()!, timeMin: start.toUTC().toISO()!, timeMax: end.toUTC().toISO()!, timezone,
    days: Array.from({ length: 7 }, (_, i) => start.plus({ days: i }).toISODate()!) };
}
export function calendarDayWindow(date: string, timezone: string) {
  const start = DateTime.fromISO(date, { zone: timezone }).startOf("day");
  if (!start.isValid) throw new Error("Invalid calendar day");
  return { startsOn: date, endsOn: date, timeMin: start.toUTC().toISO()!, timeMax: start.plus({ days: 1 }).toUTC().toISO()!, timezone, days: [date] };
}

export function calendarMonthWindow(date: string, timezone: string, weekStartsOn: number) {
  const month = DateTime.fromISO(date, { zone: timezone }).startOf("month");
  if (!month.isValid || !Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6) throw new Error("Invalid calendar month");
  const offset = (month.weekday % 7 - weekStartsOn + 7) % 7;
  const count = Math.ceil((offset + month.daysInMonth!) / 7) * 7;
  const start = month.minus({ days: offset }), end = start.plus({ days: count });
  return { startsOn: start.toISODate()!, endsOn: end.minus({ days: 1 }).toISODate()!,
    timeMin: start.toUTC().toISO()!, timeMax: end.toUTC().toISO()!, timezone,
    days: Array.from({ length: count }, (_, i) => start.plus({ days: i }).toISODate()!),
    month: month.toFormat("yyyy-MM"), label: month.setLocale("pt-BR").toFormat("LLLL 'de' yyyy"),
    previous: month.minus({ months: 1 }).toISODate()!, next: month.plus({ months: 1 }).toISODate()! };
}
const point = z.object({ date: z.string().optional(), dateTime: z.string().optional(), timeZone: z.string().optional() });
export const eventSchema = z.object({ id: z.string(), status: z.string().optional(), summary: z.string().optional(), location: z.string().optional(),
  htmlLink: z.string().optional(), start: point.optional(), end: point.optional() });
export type CalendarEvent = { key: string; editHref?: string; task?: { id: string; status: string; durationMinutes: number }; title: string; location: string | null; href: string | null; allDay: boolean; start: number; end: number; days: string[]; time: string; endTime: string; startDay: string; endDay: string };
export function safeEventLink(input?: string) {
  try { const u = new URL(input!); return u.protocol === "https:" && !u.username && !u.password && !u.port && (u.hostname === "calendar.google.com" || (u.hostname === "www.google.com" && u.pathname.startsWith("/calendar/"))) ? u.href : null; } catch { return null; }
}
export function calendarEvent(event: z.infer<typeof eventSchema>, window: ReturnType<typeof calendarWindow>, calendarId: string): CalendarEvent | null {
  if (event.status === "cancelled") return null;
  const allDay = Boolean(event.start?.date && event.end?.date);
  if (!event.start || !event.end) throw new Error("Missing event dates");
  const parse = (p: z.infer<typeof point>) => allDay
    ? DateTime.fromISO(p.date ?? "", { zone: window.timezone }).startOf("day")
    : DateTime.fromISO(p.dateTime ?? "", { zone: p.timeZone ?? window.timezone, setZone: true }).setZone(window.timezone);
  const start = parse(event.start), end = parse(event.end);
  if (!start.isValid || !end.isValid || end.toMillis() < start.toMillis()) throw new Error("Invalid event dates");
  const days = window.days.filter(day => {
    const d = DateTime.fromISO(day, { zone: window.timezone }).startOf("day");
    return start.toMillis() === end.toMillis() ? start.toMillis() >= d.toMillis() && start.toMillis() < d.plus({ days: 1 }).toMillis() : start.toMillis() < d.plus({ days: 1 }).toMillis() && end.toMillis() > d.toMillis();
  });
  return { key: JSON.stringify([calendarId, event.id]), title: event.summary?.trim().slice(0, 500) || "Sem título", location: event.location?.slice(0, 500) || null,
    href: safeEventLink(event.htmlLink), allDay, start: start.toMillis(), end: end.toMillis(), days,
    time: start.toFormat("HH:mm"), endTime: end.toFormat("HH:mm"), startDay: start.toISODate()!, endDay: end.toISODate()! };
}
