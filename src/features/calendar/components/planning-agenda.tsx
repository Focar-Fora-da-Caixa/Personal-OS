import { FormMessage } from "@/components/ui/form-message";
import { Panel } from "@/components/ui/panel";
import { InlineLink } from "@/components/ui/inline-link";
import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import "server-only";
import Link from "next/link";
import { taskAgenda, type TaskAgendaRecord } from "../task-agenda";
import { readTaskAgenda } from "../task-repository";
import { readConfig } from "@/lib/env";
import type { Database } from "../repository";
import { connectedAgenda } from "../combined";
import { calendarDayWindow, calendarWindow } from "../domain";
import { dayLabel } from "@/features/daily/domain";
import { entriesForDay, type AgendaResult } from "./agenda";

export async function PlanningAgenda({ db, userId, date, timezone, weekStartsOn, tasks }: { db: Database; userId: string; date: string; timezone: string; weekStartsOn?: number; tasks?: TaskAgendaRecord[] }) {
  const weekly = weekStartsOn !== undefined, window = weekly ? calendarWindow(date, timezone, weekStartsOn) : calendarDayWindow(date, timezone);
  const { config } = readConfig();
  let results: AgendaResult[] = [], unavailable = false;
  if (config) { try { results = await connectedAgenda(db, config, userId, window); } catch { unavailable = true; } }
  results.push(tasks ? taskAgenda(tasks, window) : await readTaskAgenda(db, userId, window));
  const failed = unavailable || results.some(result => result.error);
  const days = window.days.map(day => ({ day, entries: entriesForDay(results, day) })).filter(day => day.entries.length);
  return <Panel className="planning-agenda" aria-label={weekly ? "Compromissos da semana" : "Compromissos do dia"}><PanelHeader><h2>{weekly ? "Compromissos da semana" : "Compromissos do dia"}</h2><ActionLink prefetch={false}  href={`/calendar?view=${weekly ? "week" : "day"}&date=${date}`}>Ver calendário</ActionLink></PanelHeader>
    {failed && <FormMessage tone="error" role="status">Agenda incompleta. <InlineLink prefetch={false} href="/calendar">Abrir agenda</InlineLink></FormMessage>}
    {days.length ? days.map(({ day, entries }) => <div className="planning-agenda-day" key={day}>{weekly && <h3><Link prefetch={false} href={`/daily?date=${day}`}>{dayLabel(day)}</Link></h3>}<ul className="agenda-preview">{entries.map(event => <li key={event.key}><time>{event.allDay ? "Dia inteiro" : `${event.startDay < day ? "00:00" : event.time} – ${event.endDay > day ? "24:00" : event.endTime}`}</time><div><strong>{event.task ? <Link prefetch={false} href={event.editHref!}>{event.title}</Link> : event.title}</strong><small><span className="calendar-dot" style={{ backgroundColor: event.source.color ?? "var(--accent)" }} aria-hidden="true" />{event.source.title}</small></div></li>)}</ul></div>) : !failed && <p className="panel-copy">{results.length ? weekly ? "Sem compromissos nesta semana." : "Sem compromissos neste dia." : "Conecte ou selecione seus calendários na Agenda."}</p>}
  </Panel>;
}
