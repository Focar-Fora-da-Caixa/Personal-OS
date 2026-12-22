import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { Check, Circle, Minus, Pause } from "lucide-react";
import { civilDate, dayLabel } from "@/features/daily/domain";
import { ContextHelp } from "@/components/ui/context-help";
import { HabitCheck } from "@/features/daily/components/forms";
import { habitCalendarDay, type HabitCalendarData } from "../calendar";
import type { calendarMonthWindow } from "@/features/calendar/domain";

export function HabitCalendar({ data, date, today }: { data: HabitCalendarData & { window: ReturnType<typeof calendarMonthWindow> }; date: string; today: string }) {
  const { window, habit } = data;
  const selected = habitCalendarDay(data, date, today);
  const monthLogs = data.logs.filter(log => log.date.startsWith(window.month) && log.date <= today && Number(log.quantity) > 0);
  const weekdays = window.days.slice(0, 7).map(day => new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`)));
  const href = (date: string) => `/habits/${habit.id}?date=${date}#habit-calendar`;
  return <Panel className="habit-calendar" id="habit-calendar" aria-label="Calendário do hábito">
    <PanelHeader><div className="heading-with-help"><h2>Calendário</h2><ContextHelp label="Calendário do hábito">Selecione uma data para consultar ou ajustar o registro. Verde indica conclusão diária ou contribuição registrada em uma meta semanal/mensal. A meta por período aparece no detalhe da data, acumulada até aquele dia. Dias sem registro ficam sem marcação; pausas e dias não previstos são distintos. As regras de cada data são preservadas. Hábito arquivado permite apenas consulta.</ContextHelp></div><span className="outline-label">{monthLogs.length} {monthLogs.length === 1 ? "dia" : "dias"} com registro</span></PanelHeader>
    <nav className="habit-month-navigation" aria-label="Mês do hábito">{civilDate.safeParse(window.previous).success ? <ActionLink indicator={false}  href={href(window.previous)} aria-label="Mês anterior">Anterior</ActionLink> : <span />}<strong>{window.label}</strong>{civilDate.safeParse(window.next).success ? <ActionLink indicator={false}  href={href(window.next)} aria-label="Próximo mês">Próximo</ActionLink> : <span />}</nav>
    <ActionLink  href={href(today)}>Ir para hoje</ActionLink>
    <table className="habit-calendar-grid"><caption className="sr-only">{habit.name} · {window.label}</caption><thead><tr>{weekdays.map((name, index) => <th scope="col" key={index}>{name}</th>)}</tr></thead><tbody>{Array.from({ length: window.days.length / 7 }, (_, week) => <tr key={week}>{window.days.slice(week * 7, week * 7 + 7).map(day => {
      if (!civilDate.safeParse(day).success) return <td key={day} />;
      const item = habitCalendarDay(data, day, today);
      const Icon = item.state === "completed" ? Check : item.state === "paused" ? Pause : item.state === "partial" ? Circle : item.state === "recorded" ? Check : Minus;
      return <td key={day} data-outside={!day.startsWith(window.month)}><Link href={href(day)} data-state={item.state} data-selected={date === day} aria-current={day === today ? "date" : undefined} aria-label={`${dayLabel(day)} · ${item.label}`}><span>{Number(day.slice(8))}</span><Icon size={14} aria-hidden="true" /></Link></td>;
    })}</tr>)}</tbody></table>
    <ul className="habit-calendar-legend" aria-label="Legenda"><li><Check size={14} aria-hidden="true" />Concluído / registrado</li><li><Circle size={14} aria-hidden="true" />Parcial</li><li><Pause size={14} aria-hidden="true" />Pausa</li><li><Minus size={14} aria-hidden="true" />Sem marcação</li></ul>
    <div className="habit-calendar-selected" aria-label="Data selecionada"><h3>{dayLabel(date)}</h3><p className="muted">{selected.label}{selected.paused && selected.log && Number(selected.log.quantity) > 0 ? " · Pausa nesta data" : ""}</p>{selected.editable && selected.schedule ? <HabitCheck key={`${date}:${selected.log?.version ?? 0}`} date={date} future={false} period={selected.period} habit={{ id: habit.id, name: habit.name, recordingMode: selected.schedule.recordingMode, frequency: selected.schedule.frequency, target: selected.schedule.target, unit: selected.schedule.unit, quantity: selected.log?.quantity ?? "0", version: selected.log?.version ?? 0, completed: selected.state === "completed" }} /> : selected.schedule && selected.log ? <p>{Number(selected.log.quantity)} {selected.schedule.unit} registrados{selected.period && (selected.schedule.frequency === "weekly" || selected.schedule.frequency === "monthly") ? ` · ${selected.period.total} / ${Number(selected.schedule.target)} ${selected.schedule.unit} no período até esta data` : ""}</p> : null}</div>
  </Panel>;
}
