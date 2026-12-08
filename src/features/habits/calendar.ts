import { civilDate, isHabitDay } from "@/features/daily/domain";
import { isPaused } from "@/features/routines/domain";
import { habitPeriod, quantityUnits, sumQuantities } from "@/features/daily/habit-period";
import type { habits, habitSchedules, habitLogs, habitPauses } from "@/lib/db/schema";
export type HabitCalendarData = { habit: typeof habits.$inferSelect; schedules: typeof habitSchedules.$inferSelect[]; logs: typeof habitLogs.$inferSelect[]; pauses: typeof habitPauses.$inferSelect[] };
export const habitDayLabels = { completed: "Concluído", partial: "Parcial", recorded: "Registrado no período", empty: "Sem registro", paused: "Pausa", rest: "Não previsto", future: "Futuro", unavailable: "Não iniciado" };
export type HabitDayState = keyof typeof habitDayLabels;
export function habitCalendarDay(data: HabitCalendarData, date: string, today: string) {
  civilDate.parse(date);
  const log = data.logs.find(row => row.date === date);
  const schedule = log ? data.schedules.find(row => row.id === log.scheduleId) : data.schedules.find(row => row.effectiveFrom <= date && (!row.effectiveUntil || row.effectiveUntil >= date));
  const paused = isPaused(data.pauses, date);
  const planned = date >= data.habit.startedOn && !!schedule && isHabitDay(schedule, date);
  const positive = !!log && quantityUnits(log.quantity) > 0n;
  const grouped = schedule?.frequency === "weekly" || schedule?.frequency === "monthly";
  const state: HabitDayState = date > today ? "future" : positive && schedule ? grouped ? "recorded" : quantityUnits(log!.quantity) >= quantityUnits(schedule.target) ? "completed" : "partial" : paused ? "paused" : date < data.habit.startedOn || !schedule ? "unavailable" : planned ? "empty" : "rest";
  const period = schedule ? habitPeriod(schedule, date) : null;
  const total = schedule && period ? sumQuantities(data.logs.filter(row => row.scheduleId === schedule.id && row.date >= period.startsOn && row.date <= date && row.date <= today).map(row => row.quantity)) : "0";
  return { date, state, label: habitDayLabels[state], schedule, log, paused, editable: date <= today && planned && !paused && !data.habit.archivedAt, period: period ? { ...period, total, completed: !!schedule && quantityUnits(total) >= quantityUnits(schedule.target) } : undefined };
}
