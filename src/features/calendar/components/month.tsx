"use client";
import { Panel } from "@/components/ui/panel";

import { useRef, useState, type KeyboardEvent } from "react";
import { ContextHelp } from "@/components/ui/context-help";
import { civilDate, dayLabel } from "@/features/daily/domain";
import { AgendaDays, entriesForDay, type AgendaResult } from "./agenda";

export function CalendarMonth({ days, month, date, today, results }: { days: string[]; month: string; date: string; today: string; results: AgendaResult[] }) {
  const [selected, setSelected] = useState(days.includes(date) ? date : `${month}-01`);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const weekdays = days.slice(0, 7).map(day => new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)).replace(".", ""));
  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = ({ ArrowLeft: index - 1, ArrowRight: index + 1, ArrowUp: index - 7, ArrowDown: index + 7, Home: index - index % 7, End: index - index % 7 + 6 } as Record<string, number>)[event.key];
    if (target !== undefined) { event.preventDefault(); buttons.current[target]?.focus(); }
  }
  return <div className="calendar-month-layout">
    <Panel className="calendar-month-panel" aria-label="Calendário mensal">
      <div className="calendar-month-caption"><ul className="month-legend" aria-label="Calendários visíveis">{results.map(result => <li key={result.source.calendarId}><span className="month-event-dot" style={{ backgroundColor: result.source.color ?? "var(--accent)" }} />{result.source.title}</li>)}</ul><ContextHelp label="Calendário mensal">Selecione um dia para ver os compromissos. As cores identificam os calendários. Para editar eventos Google, use Editar evento e autorize a edição. O iCloud permanece somente leitura.</ContextHelp></div>
      <table className="month-grid"><caption className="sr-only">Calendário mensal de {month}</caption><thead><tr>{weekdays.map((day, i) => <th scope="col" key={i}>{day}</th>)}</tr></thead>
        <tbody>{Array.from({ length: days.length / 7 }, (_, week) => <tr key={week}>{days.slice(week * 7, week * 7 + 7).map((day, weekday) => {
          const entries = entriesForDay(results, day), index = week * 7 + weekday;
          return <td key={day} data-outside={!day.startsWith(month)} data-selected={day === selected} data-today={day === today}>
            <button type="button" ref={node => { buttons.current[index] = node; }} className="month-day" aria-label={`${dayLabel(day)} · ${entries.length} ${entries.length === 1 ? "compromisso" : "compromissos"}`} aria-pressed={selected === day} aria-current={day === today ? "date" : undefined} disabled={!civilDate.safeParse(day).success} onClick={() => setSelected(day)} onKeyDown={event => move(event, index)}>
              <span className="month-day-number">{Number(day.slice(8))}</span>
              <span className="month-day-events">{entries.slice(0, 3).map(entry => <span key={entry.key} className="month-event"><span className="month-event-dot" style={{ backgroundColor: entry.source.color ?? "var(--accent)" }} /><span>{!entry.allDay && `${entry.startDay === day ? entry.time : "00:00"} `}{entry.title}</span></span>)}</span>
              {entries.length > 3 && <span className="month-more">+{entries.length - 3}</span>}
              {entries.length > 0 && <span className="month-mobile-count" aria-hidden="true"><span className="month-event-dot" style={{ backgroundColor: entries[0].source.color ?? "var(--accent)" }} />{entries.length}</span>}
            </button>
          </td>;
        })}</tr>)}</tbody>
      </table>
    </Panel>
    <div className="calendar-selected-day" aria-live="polite" aria-atomic="true"><AgendaDays days={[selected]} today={today} results={results} /></div>
  </div>;
}
