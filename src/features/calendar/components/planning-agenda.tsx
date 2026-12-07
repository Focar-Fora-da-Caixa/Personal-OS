import "server-only";
import Link from "next/link";
import { readConfig } from "@/lib/env";
import type { Database } from "../repository";
import { connectedAgenda } from "../combined";
import { calendarDayWindow, calendarWindow } from "../domain";
import { dayLabel } from "@/features/daily/domain";
import { entriesForDay, type AgendaResult } from "./agenda";

export async function PlanningAgenda({ db, userId, date, timezone, weekStartsOn }: { db: Database; userId: string; date: string; timezone: string; weekStartsOn?: number }) {
  const weekly = weekStartsOn !== undefined, window = weekly ? calendarWindow(date, timezone, weekStartsOn) : calendarDayWindow(date, timezone);
  const { config } = readConfig();
  let results: AgendaResult[] = [], unavailable = false;
  if (config) { try { results = await connectedAgenda(db, config, userId, window); } catch { unavailable = true; } }
  const failed = unavailable || results.some(result => result.error);
  const days = window.days.map(day => ({ day, entries: entriesForDay(results, day) })).filter(day => day.entries.length);
  return <section className="panel planning-agenda" aria-label={weekly ? "Compromissos da semana" : "Compromissos do dia"}><div className="panel-heading"><h2>{weekly ? "Compromissos da semana" : "Compromissos do dia"}</h2><Link prefetch={false} className="text-link" href={`/calendar?view=${weekly ? "week" : "day"}&date=${date}`}>Ver calendário</Link></div>
    {failed && <p className="form-error" role="status">Agenda incompleta. <Link prefetch={false} href="/calendar">Ver conexões</Link></p>}
    {days.length ? days.map(({ day, entries }) => <div className="planning-agenda-day" key={day}>{weekly && <h3><Link prefetch={false} href={`/daily?date=${day}`}>{dayLabel(day)}</Link></h3>}<ul className="agenda-preview">{entries.map(event => <li key={event.key}><time>{event.allDay ? "Dia inteiro" : `${event.startDay < day ? "00:00" : event.time} – ${event.endDay > day ? "24:00" : event.endTime}`}</time><div><strong>{event.title}</strong><small><span className="calendar-dot" style={{ backgroundColor: event.source.color ?? "var(--accent)" }} aria-hidden="true" />{event.source.title}</small></div></li>)}</ul></div>) : !failed && <p className="panel-copy">{results.length ? weekly ? "Sem compromissos nesta semana." : "Sem compromissos neste dia." : "Conecte ou selecione seus calendários na Agenda."}</p>}
  </section>;
}
