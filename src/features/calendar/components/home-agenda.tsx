import { FormMessage } from "@/components/ui/form-message";
import { Panel } from "@/components/ui/panel";
import { InlineLink } from "@/components/ui/inline-link";
import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import "server-only";
import Link from "next/link";
import { readTaskAgenda } from "../task-repository";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { connectedAgenda } from "../combined";
import { calendarDayWindow } from "../domain";
import type { AgendaResult } from "./agenda";
import { entriesForDay } from "./agenda";

export async function HomeAgenda({ userId, date, timezone }: { userId: string; date: string; timezone: string }) {
  const { config } = readConfig(), db = getDatabase(), window = calendarDayWindow(date, timezone);
  let results: AgendaResult[] = [], unavailable = false;
  if (config) { try { results = await connectedAgenda(db, config, userId, window); } catch { unavailable = true; } }
  results.push(await readTaskAgenda(db, userId, window));
  const entries = entriesForDay(results, date), failed = unavailable || results.some(result => result.error);
    return <Panel className="home-agenda"><PanelHeader><h2>Agenda de hoje</h2><ActionLink  prefetch={false} href="/calendar">Abrir agenda</ActionLink></PanelHeader>
      {failed && <FormMessage tone="error" role="status">Alguns compromissos ou horários precisam de atenção. <InlineLink href="/calendar" prefetch={false}>Abrir agenda</InlineLink></FormMessage>}
      {entries.length ? <ul className="agenda-preview">{entries.slice(0, 5).map(event => <li key={event.key}><time>{event.allDay ? "Dia inteiro" : event.startDay === date ? event.time : "00:00"}</time><div><strong>{event.task ? <Link prefetch={false} href={event.editHref!}>{event.title}</Link> : event.title}</strong><small><span className="calendar-dot" style={{ backgroundColor: event.source.color ?? "var(--accent)" }} />{event.source.title}</small></div></li>)}</ul> : !failed && <p className="panel-copy">{results.length ? "Sem compromissos hoje." : "Conecte ou selecione seus calendários na Agenda."}</p>}
      {entries.length > 5 && <ActionLink  href={`/calendar?date=${date}`} prefetch={false}>Ver todos os compromissos</ActionLink>}
    </Panel>;
}
