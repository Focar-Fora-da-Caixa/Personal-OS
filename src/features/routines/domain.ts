import { z } from "zod";
import { civilDate, quantityInput, shiftDate } from "@/features/daily/domain";
import { optionalDate, optionalId, startOfWeek } from "@/features/planning/domain";

export const RECURRENCE_WINDOW_DAYS = 30;
const recurrenceFields = { title: z.string().trim().min(1).max(240), description: z.string().trim().max(20000), areaId: optionalId, projectId: optionalId,
  frequency: z.enum(["daily", "weekdays", "monthly"]), interval: z.coerce.number().int().min(1).max(365), weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7), monthDay: z.coerce.number().int().min(1).max(31), endsOn: optionalDate,
};
export const recurrenceInput = z.object({ ...recurrenceFields, startsOn: civilDate })
  .refine(value => !value.endsOn || value.endsOn >= value.startsOn).refine(value => value.frequency !== "weekdays" || value.weekdays.length > 0);
export const recurrenceEditInput = z.object({ ...recurrenceFields, id: z.uuid(), expectedVersion: z.coerce.number().int().positive() })
  .refine(value => value.frequency !== "weekdays" || value.weekdays.length > 0);
export const versionInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive() });
export const recurrenceToggleInput = versionInput.extend({ active: z.enum(["yes", "no"]) });
export const scheduleInput = versionInput.extend({ recordingMode: z.enum(["check", "count"]).optional(), effectiveFrom: civilDate, frequency: z.enum(["daily", "weekdays", "weekly", "monthly"]), weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7), target: quantityInput.refine(value => Number(value) > 0), unit: z.string().trim().min(1).max(40) }).refine(value => value.frequency !== "weekdays" || value.weekdays.length > 0);
export const pauseInput = versionInput.extend({ startsOn: civilDate, endsOn: optionalDate, reason: z.string().trim().max(500) }).refine(value => !value.endsOn || value.endsOn >= value.startsOn);
export const pauseEndInput = versionInput.extend({ pauseId: z.uuid() });

type Rule = { startsOn: string; endsOn: string | null; frequency: "daily" | "weekdays" | "monthly"; interval: number; weekdays: number[]; monthDay: number; weekStartsOn: number };
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
export function occursOn(rule: Rule, date: string) {
  if (date < rule.startsOn || (rule.endsOn && date > rule.endsOn)) return false;
  if (rule.frequency === "daily") return daysBetween(rule.startsOn, date) % rule.interval === 0;
  if (rule.frequency === "weekdays") return rule.weekdays.includes(new Date(`${date}T12:00:00Z`).getUTCDay()) && Math.floor(daysBetween(startOfWeek(rule.startsOn, rule.weekStartsOn), date) / 7) % rule.interval === 0;
  const [startYear, startMonth] = rule.startsOn.split("-").map(Number);
  const [year, month, day] = date.split("-").map(Number);
  return day === rule.monthDay && ((year - startYear) * 12 + month - startMonth) % rule.interval === 0;
}
export function occurrenceDates(rule: Rule, from: string, until: string) {
  const dates: string[] = [];
  for (let date = from, scanned = 0; date <= until && scanned < RECURRENCE_WINDOW_DAYS; date = shiftDate(date, 1), scanned++) if (occursOn(rule, date)) dates.push(date);
  return dates;
}
export function isPaused(pauses: { startsOn: string; endsOn: string | null }[], date: string) {
  return pauses.some(pause => pause.startsOn <= date && (!pause.endsOn || pause.endsOn >= date));
}

export function recurrencePreview(rule: Rule & { nextGenerationOn: string }, today: string) {
  const from = [today, rule.startsOn, rule.nextGenerationOn].sort().at(-1)!;
  if (from > "2199-12-31") return { from, until: "2199-12-31", dates: [] as string[] };
  const until = [shiftDate(from, RECURRENCE_WINDOW_DAYS - 1), rule.endsOn ?? "2199-12-31", "2199-12-31"].sort()[0];
  return { from, until, dates: from > until ? [] : occurrenceDates(rule, from, until).slice(0, 5) };
}
