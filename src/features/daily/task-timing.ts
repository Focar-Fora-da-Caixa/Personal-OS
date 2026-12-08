import { DateTime } from "luxon";
import { DomainError } from "@/lib/domain-error";
import { resolveTaskTiming, type TaskTiming } from "./task-duration";
export * from "./task-duration";

export function taskTimeRange(date: string, timing: TaskTiming, timezone: string) {
  if (timing.scheduledTime === null || timing.durationMinutes === null) return null;
  resolveTaskTiming(date, timing);
  const value = `${date}T${timing.scheduledTime}`, start = DateTime.fromISO(value, { zone: timezone });
  if (!start.isValid || start.toFormat("yyyy-MM-dd'T'HH:mm") !== value) throw new DomainError("Este horário não existe no seu fuso. Escolha outro horário para a tarefa.");
  if (start.getPossibleOffsets().length > 1) throw new DomainError("Este horário ocorre duas vezes no seu fuso. Escolha outro horário para a tarefa.");
  return { start, end: start.plus({ minutes: timing.durationMinutes }) };
}
