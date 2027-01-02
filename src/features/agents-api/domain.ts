import { z } from "zod";
import { DateTime } from "luxon";
import { civilDate } from "@/features/daily/domain";
import { resolveTaskTiming, taskTimeRange, type TaskTimingPatch } from "@/features/daily/task-timing";
export class AgentError extends Error {
  constructor(public status: number, public code: string, message: string, public retryAfter?: number) { super(message); }
}
export const READ_LIMIT = 120, WRITE_LIMIT = 30, MAX_BODY_BYTES = 65536;
export const tokenSettings = z.object({ name: z.string().trim().min(1).max(80), days: z.coerce.number().refine(value => [7, 30, 90].includes(value)), canWrite: z.boolean(), canReadJournal: z.boolean().default(false), canFinance: z.boolean().default(false) });
const timing = { scheduled_date: civilDate.nullable().optional(), scheduled_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional(), duration_minutes: z.number().int().min(1).max(1440).nullable().optional(), due_at: z.string().datetime({ offset: true }).nullable().optional() };
const taskFields = { title: z.string().trim().min(1).max(240), notes: z.string().max(20000).optional(), ...timing };
const noDuplicateTiming = (input: { due_at?: string | null; scheduled_date?: string | null; scheduled_time?: string | null }) => input.due_at === undefined || (input.scheduled_date === undefined && input.scheduled_time === undefined);
export const createTaskInput = z.object({ ...taskFields, area_id: z.uuid().optional(), goal_id: z.uuid().optional(), project_id: z.uuid().optional() }).strict().refine(noDuplicateTiming, "Use due_at ou scheduled_date/scheduled_time, não ambos.");
export const patchTaskInput = z.object({ title: taskFields.title.optional(), notes: taskFields.notes, ...timing, expected_version: z.number().int().positive().max(2147483646), status: z.enum(["open", "done"]).optional(), archived: z.boolean().optional() }).strict().refine(noDuplicateTiming, "Use apenas uma forma de data/horário.").refine(input => Object.keys(input).some(key => key !== "expected_version"), "Informe ao menos um campo para alterar.");
export const inboxInput = z.object({ text: z.string().trim().min(1).max(20000) }).strict();
export const taskQuery = z.object({ status: z.enum(["open", "done", "all"]).default("open"), due_before: civilDate.optional(), area_id: z.uuid().optional(), limit: z.coerce.number().int().min(1).max(50).default(25), cursor: z.string().min(1).max(1000).optional() }).strict();
export function resolveAgentTiming(input: { scheduled_date?: string | null; scheduled_time?: string | null; duration_minutes?: number | null; due_at?: string | null }, timezone: string, current: { scheduledDate: string | null; scheduledTime: string | null; durationMinutes: number | null } = { scheduledDate: null, scheduledTime: null, durationMinutes: null }) {
  let date = input.scheduled_date === undefined ? current.scheduledDate : input.scheduled_date;
  const patch: TaskTimingPatch = { ...(input.scheduled_time !== undefined ? { scheduledTime: input.scheduled_time } : {}), ...(input.duration_minutes !== undefined ? { durationMinutes: input.duration_minutes } : {}) };
  if (input.due_at !== undefined) {
    if (input.due_at === null) { date = null; patch.scheduledTime = null; }
    else {
      const instant = DateTime.fromISO(input.due_at, { setZone: true }).setZone(timezone);
      if (!instant.isValid || instant.second !== 0 || instant.millisecond !== 0) throw new AgentError(400, "invalid_input", "due_at deve ter fuso e precisão de minuto.");
      date = instant.toISODate()!; patch.scheduledTime = instant.toFormat("HH:mm");
    }
  }
  try { const resolved = resolveTaskTiming(date, patch, current); if (resolved.scheduledTime) taskTimeRange(date!, resolved, timezone); return { scheduledDate: date, ...resolved }; }
  catch { throw new AgentError(400, "invalid_input", "Data/horário inválidos. Um horário exige duração em minutos e deve existir no fuso da conta."); }
}
export function idempotencyKey(value: string | null) {
  if (!value || !/^[A-Za-z0-9:_-]{8,128}$/.test(value)) throw new AgentError(400, "idempotency_key_required", "Envie Idempotency-Key com 8 a 128 letras, números, :, _ ou -.");
  return value;
}
