import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { dayLabel } from "@/features/daily/domain";
import type { CalendarEvent } from "../domain";
export type AgendaResult = { source: { calendarId: string; title: string; color: string | null }; events: CalendarEvent[]; error: string };
export function entriesForDay(results: AgendaResult[], day: string) {
  return results.flatMap(r => r.events.filter(e => e.days.includes(day)).map(event => ({ ...event, source: r.source }))).sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start || a.title.localeCompare(b.title));
}
export function AgendaDays({ days, today, results }: { days: string[]; today: string; results: AgendaResult[] }) {
  const failed = results.filter(r => r.error);
  return <div className="calendar-days">{days.map(day => {
            const entries = entriesForDay(results, day);
            return <section key={day} className={`panel calendar-day ${day === today ? "is-today" : ""}`}><PanelHeader><h2>{dayLabel(day)}</h2><ActionLink  href={`/daily?date=${day}`}>Planejar dia</ActionLink></PanelHeader>{entries.length ? <ul className="calendar-events">{entries.map(e => <li key={e.key} data-task-status={e.task?.status}><div className="calendar-event-time">{e.allDay ? "Dia inteiro" : e.start === e.end ? e.time : `${e.startDay === day ? e.time : "00:00"} – ${e.endDay === day ? e.endTime : "24:00"}`}{e.days.length > 1 && <small>Mais de um dia</small>}</div><div><h3>{e.href ? <a href={e.href} target="_blank" rel="noopener noreferrer">{e.title}<span className="sr-only"> (abrir no Google Calendar)</span></a> : e.title}</h3>{e.task?.status === "done" && <span className="status-tone" data-tone="success">Concluída</span>}<p><span className="calendar-dot" style={{ backgroundColor: e.source.color ?? "var(--accent)" }} aria-hidden="true" />{e.source.title}</p>{e.location && <p>{e.location}</p>}{e.editHref && <Link prefetch={false} className="text-link" href={e.editHref}>{e.task ? "Abrir tarefa" : "Editar evento"}</Link>}</div></li>)}</ul> : <p className="panel-copy">{failed.length ? "Nenhum evento carregado. Há calendários com falha de consulta." : "Sem compromissos neste dia."}</p>}</section>;
          })}</div>;
}
