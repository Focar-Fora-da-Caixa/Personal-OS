import { ActionButton } from "@/components/ui/action-button";
import { Input } from "@/components/ui/form-controls";
import { ActionLink } from "@/components/ui/action-link";
import { ContextHelp } from "@/components/ui/context-help";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { dayLabel, shiftDate } from "../domain";
import type { listHabitDays } from "../repository";
import { HabitCheck, TaskRow, type TaskView } from "./forms";

export function DayNavigation({ date, today, path }: { date: string; today: string; path: string }) {
  return <nav className="day-navigation" aria-label="Selecionar dia"><div className="day-links"><ActionLink indicator={false}  href={`${path}?date=${shiftDate(date, -1)}`} aria-label="Dia anterior"><ChevronLeft size={18} /></ActionLink><ActionLink indicator={false} variant={date === today ? "primary" : "secondary"} href={path}>Hoje</ActionLink><ActionLink indicator={false} variant={date === shiftDate(today, 1) ? "primary" : "secondary"} href={`${path}?date=${shiftDate(today, 1)}`}>Amanhã</ActionLink><ActionLink indicator={false}  href={`${path}?date=${shiftDate(date, 1)}`} aria-label="Próximo dia"><ChevronRight size={18} /></ActionLink></div><form action={path} className="date-picker"><label className="sr-only" htmlFor="selected-date">Ir para uma data</label><Input id="selected-date" type="date" name="date" defaultValue={date} required min="1900-01-01" max="2199-12-31" /><ActionButton type="submit">Ir</ActionButton></form></nav>;
}
export function TaskList({ tasks, today, empty = "Nenhuma tarefa por aqui ainda." }: { tasks: TaskView[]; today: string; empty?: string }) {
  return tasks.length ? <ul className="task-list">{tasks.map(task => <TaskRow key={`${task.id}:${task.version}`} task={task} today={today} />)}</ul> : <p className="panel-copy list-empty">{empty}</p>;
}
export function HabitsForDay({ habits, date, today }: { habits: Awaited<ReturnType<typeof listHabitDays>>; date: string; today: string }) {
  return <>{date > today && <ContextHelp label="Como funciona">Os registros ficam disponíveis quando o dia chegar.</ContextHelp>}{habits.length ? habits.map(({ habit, schedule, log, period }) => <HabitCheck key={`${habit.id}:${log?.version ?? 0}:${date}`} date={date} future={date > today} period={period} habit={{ recordingMode: schedule.recordingMode, frequency: schedule.frequency, id: habit.id, name: habit.name, target: schedule.target, unit: schedule.unit, quantity: log?.quantity ?? "0", version: log?.version ?? 0, completed: log?.state === "completed" }} />) : <div className="list-empty"><p className="panel-copy">Nenhum hábito para {dayLabel(date)}.</p><ActionLink  href="/habits">Gerenciar hábitos</ActionLink></div>}</>;
}
