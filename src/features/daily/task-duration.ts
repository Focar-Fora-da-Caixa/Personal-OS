import { DomainError } from "@/lib/domain-error";

export const MAX_TASK_DURATION_MINUTES = 24 * 60;
export type TaskTiming = { scheduledTime: string | null; durationMinutes: number | null };
export type TaskTimingPatch = { scheduledTime?: string | null; durationMinutes?: number | null };
export function resolveTaskTiming(date: string | null, patch: TaskTimingPatch, current: TaskTiming = { scheduledTime: null, durationMinutes: null }): TaskTiming {
  const scheduledTime = patch.scheduledTime === undefined ? date ? current.scheduledTime : null : patch.scheduledTime;
  const durationMinutes = patch.durationMinutes === undefined ? current.durationMinutes : patch.durationMinutes;
  if (durationMinutes !== null && (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > MAX_TASK_DURATION_MINUTES)) throw new DomainError("A duração deve ser de 1 a 1440 minutos.");
  if (scheduledTime !== null && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(scheduledTime) || !date || durationMinutes === null)) throw new DomainError("Para definir um horário, escolha a data e a duração da tarefa.");
  return { scheduledTime, durationMinutes };
}
export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60), remainder = minutes % 60;
  return hours ? `${hours}h${remainder ? ` ${remainder}min` : ""}` : `${remainder}min`;
}
export function taskWorkload(tasks: { status: string; durationMinutes?: number | null }[]) {
  const active = tasks.filter(task => task.status !== "canceled");
  return { minutes: active.reduce((sum, task) => sum + (task.durationMinutes ?? 0), 0), withoutEstimate: active.filter(task => task.durationMinutes == null).length };
}
