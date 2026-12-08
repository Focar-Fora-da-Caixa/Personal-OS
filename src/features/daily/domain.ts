import { z } from "zod";
import { MAX_TASK_DURATION_MINUTES } from "./task-duration";

export const civilDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value && value >= "1900-01-01" && value <= "2199-12-31";
});
export function todayIn(timezone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find(part => part.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
export function shiftDate(value: string, days: number) {
  const date = new Date(`${civilDate.parse(value)}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function dayLabel(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}
export function isHabitDay(schedule: { effectiveFrom: string; effectiveUntil: string | null; frequency: "daily" | "weekdays" | "weekly" | "monthly"; weekdays: number[] }, date: string) {
  return date >= schedule.effectiveFrom && (!schedule.effectiveUntil || date <= schedule.effectiveUntil) &&
    (schedule.frequency !== "weekdays" || schedule.weekdays.includes(new Date(`${date}T12:00:00Z`).getUTCDay()));
}

const optionalDate = z.preprocess(value => value === "" ? null : value, civilDate.nullable());
export const captureInput = z.object({ goalId: z.union([z.uuid(), z.literal("")]).optional().transform(value => value || null), title: z.string().trim().min(1).max(240), scheduledDate: optionalDate, projectId: z.union([z.uuid(), z.literal("")]).optional().transform(value => value || null) });
const optionalClock = z.preprocess(value => value === "" ? null : value, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional());
const optionalDuration = z.preprocess(value => value === "" ? null : value, z.coerce.number().int().min(1).max(MAX_TASK_DURATION_MINUTES).nullable().optional());
export const taskInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), title: z.string().trim().min(1).max(240), description: z.string().trim().max(20000), scheduledDate: optionalDate, scheduledTime: optionalClock, durationMinutes: optionalDuration, status: z.enum(["inbox", "todo", "in_progress", "done", "canceled"]), archive: z.enum(["yes", "no"]).default("no") });
export const planInput = z.object({ date: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), notes: z.string().trim().max(20000), main: z.union([z.uuid(), z.literal("")]), secondary1: z.union([z.uuid(), z.literal("")]), secondary2: z.union([z.uuid(), z.literal("")]), secondary3: z.union([z.uuid(), z.literal("")]) }).refine(value => {
  const ids = [value.main, value.secondary1, value.secondary2, value.secondary3].filter(Boolean);
  return ids.length === new Set(ids).size;
}, { message: "Uma tarefa não pode ocupar duas prioridades." });
export const quantityInput = z.string().trim().regex(/^\d{1,9}([.,]\d{1,6})?$/).transform(value => value.replace(",", "."));
export const habitInput = z.object({ recordingMode: z.enum(["check", "count"]).optional(), name: z.string().trim().min(1).max(240), areaId: z.uuid(), frequency: z.enum(["daily", "weekdays", "weekly", "monthly"]), weekdays: z.array(z.coerce.number().int().min(0).max(6)), target: quantityInput.refine(value => Number(value) > 0), unit: z.string().trim().min(1).max(40) }).refine(value => value.frequency !== "weekdays" || value.weekdays.length > 0);
export const habitLogInput = z.object({ id: z.uuid(), date: civilDate, quantity: quantityInput, expectedVersion: z.coerce.number().int().nonnegative() });
export type ActionState = { status: "idle" | "error" | "success"; message: string };
export const initialState: ActionState = { status: "idle", message: "" };
