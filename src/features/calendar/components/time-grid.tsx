"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Panel } from "@/components/ui/panel";

import { ActionLink, NativeActionLink } from "@/components/ui/action-link";

import { PanelHeader } from "@/components/ui/headings";

import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { ContextHelp } from "@/components/ui/context-help";
import { durationLabel } from "@/features/daily/task-duration";
import { dayLabel } from "@/features/daily/domain";
import { entriesForDay, type AgendaResult } from "./agenda";
import { placeTimedEvents } from "../time-grid";

type Entry = ReturnType<typeof entriesForDay>[number];
export function CalendarTimeGrid({ days, today, results, timezone, provider }: { days: string[]; today: string; results: AgendaResult[]; timezone: string; provider: string }) {
  const [selected, setSelected] = useState<Entry | null>(null);
  const initialized = useRef(false);
  const origin = useRef<HTMLButtonElement | null>(null);
  const timed = days.map(day => placeTimedEvents(entriesForDay(results, day), day));
  const open = (event: Entry, button: HTMLButtonElement) => { origin.current = button; setSelected(event); };
  const time = (value: number) => new Intl.DateTimeFormat("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset" }).format(new Date(value));
  return <div className="calendar-time-layout">
    <div className="calendar-time-caption"><ul className="month-legend" aria-label="Calendários visíveis">{results.map(result => <li key={result.source.calendarId}><span className="month-event-dot" style={{ backgroundColor: result.source.color ?? "var(--accent)" }} aria-hidden="true" />{result.source.title}</li>)}</ul><span>{timezone}</span><ContextHelp label="Grade de horários">Eventos de dia inteiro ficam acima dos horários. Compromissos simultâneos aparecem lado a lado. No celular, deslize a semana na horizontal ou escolha Dia. Os horários usam seu fuso; os detalhes mostram o deslocamento UTC para distinguir mudanças de horário de verão. Eventos curtos têm altura mínima para facilitar o toque. Para editar eventos Google, abra os detalhes. O iCloud permanece somente leitura.</ContextHelp></div>
    <div className="calendar-time-scroll" role="region" aria-label={days.length === 1 ? "Grade diária de horários" : "Grade semanal de horários"} tabIndex={0} ref={node => { if (node && !initialized.current) { node.scrollTop = 6 * 64; initialized.current = true; } }}>
      <div className={`calendar-time-surface ${days.length === 1 ? "is-single-day" : ""}`} style={{ "--day-count": days.length } as CSSProperties}>
        <div className="calendar-time-sticky"><div className="calendar-time-head"><span className="time-corner">Hora</span>{days.map(day => <Link key={day} prefetch={false} href={`/calendar?provider=${provider}&view=day&date=${day}`} aria-current={day === today ? "date" : undefined}>{dayLabel(day)}</Link>)}</div>
        <div className="calendar-all-day"><span>Dia inteiro</span>{days.map(day => <ul key={day} aria-label={`Dia inteiro · ${dayLabel(day)}`}>{entriesForDay(results, day).filter(event => event.allDay).map(event => <li key={event.key}><button className="calendar-all-day-event" type="button" onClick={e => open(event, e.currentTarget)}><span className="calendar-dot" style={{ backgroundColor: event.source.color ?? "var(--accent)" }} aria-hidden="true" />{event.title}</button></li>)}</ul>)}</div></div>
        <div className="calendar-time-body"><div className="calendar-time-hours" aria-hidden="true">{Array.from({ length: 24 }, (_, hour) => <span key={hour} style={{ top: hour * 64 }}>{String(hour).padStart(2, "0")}:00</span>)}</div>
          {days.map((day, index) => <div className="calendar-time-column" key={day} aria-label={dayLabel(day)}>{timed[index].map(row => <button key={row.event.key} type="button" className="calendar-time-event" data-task-status={row.event.task?.status} data-task-overdue={!!row.event.task && row.event.task.status !== "done" && row.event.startDay < today} style={{ top: row.start / 60 * 64, height: (row.visibleEnd - row.start) / 60 * 64, left: `calc(${row.column / row.columns * 100}% + 2px)`, width: `calc(${100 / row.columns}% - 4px)`, "--event-color": row.event.source.color ?? "var(--accent)" } as CSSProperties} aria-label={`${row.event.task ? `Tarefa${row.event.task.status === "done" ? " concluída" : row.event.startDay < today ? " atrasada" : ""}: ` : ""}${row.event.title} · ${time(row.event.start)} a ${time(row.event.end)} · ${row.event.source.title}`} onClick={e => open(row.event, e.currentTarget)}><span>{row.event.task && `${row.event.task.status === "done" ? "Concluída" : row.event.startDay < today ? "Atrasada" : "Tarefa"} · `}{row.event.startDay < day ? "00:00" : row.event.time} – {row.event.endDay > day ? "24:00" : row.event.endTime}</span><strong>{row.event.title}</strong></button>)}</div>)}
        </div>
      </div>
    </div>
    {selected && <Panel className="calendar-event-details" aria-label={selected.task ? "Detalhes da tarefa" : "Detalhes do compromisso"}><PanelHeader><h2 ref={node => { node?.focus(); }} tabIndex={-1}>{selected.title}</h2><ActionButton type="button" onClick={() => { setSelected(null); origin.current?.focus(); }}>Fechar detalhes</ActionButton></PanelHeader><p>{selected.allDay ? `${dayLabel(selected.startDay)} · Dia inteiro` : `${dayLabel(selected.startDay)} · ${time(selected.start)} → ${dayLabel(selected.endDay)} · ${time(selected.end)}`}</p><p className="muted">{selected.source.title}{selected.task && ` · ${durationLabel(selected.task.durationMinutes)} estimados${selected.task.status === "done" ? " · Concluída" : selected.startDay < today ? " · Atrasada" : ""}`}</p>{selected.location && <p>{selected.location}</p>}{selected.editHref && <ActionLink indicator={false} prefetch={false}  href={selected.editHref}>{selected.task ? "Abrir tarefa" : "Editar evento"}</ActionLink>}{selected.href && <NativeActionLink  href={selected.href} target="_blank" rel="noopener noreferrer">Abrir no Google Calendar</NativeActionLink>}</Panel>}
  </div>;
}
