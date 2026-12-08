import { shiftDate } from "@/features/daily/domain";
import { taskTimeRange } from "@/features/daily/task-timing";
import { calendarEvent, type calendarWindow } from "./domain";
import type { AgendaResult } from "./components/agenda";
export type TaskAgendaRecord = { id: string; title: string; status: string; scheduledDate: string | null; scheduledTime: string | null; durationMinutes: number | null; archivedAt: Date | null };
export function taskAgenda(tasks: TaskAgendaRecord[], window: ReturnType<typeof calendarWindow>): AgendaResult {
  const result: AgendaResult = { source: { calendarId: "local:tasks", title: "Tarefas", color: null }, events: [], error: "" };
  let invalid = 0;
  const from = window.startsOn > "1900-01-01" ? shiftDate(window.startsOn, -1) : "1900-01-01";
  for (const task of tasks) {
    if (task.archivedAt || task.status === "canceled" || !task.scheduledDate || !task.scheduledTime || task.scheduledDate < from || task.scheduledDate > window.endsOn) continue;
    try {
      const range = taskTimeRange(task.scheduledDate, task, window.timezone);
      if (!range) { invalid++; continue; }
      const event = calendarEvent({ id: task.id, summary: task.title, start: { dateTime: range.start.toISO()! }, end: { dateTime: range.end.toISO()! } }, window, "local:tasks");
      if (event?.days.length) result.events.push({ ...event, editHref: `/tasks/${task.id}`, task: { id: task.id, status: task.status, durationMinutes: task.durationMinutes! } });
    } catch { invalid++; }
  }
  if (invalid) result.error = "Há tarefas com horários inválidos no fuso atual. Revise o planejamento em Tarefas.";
  return result;
}
