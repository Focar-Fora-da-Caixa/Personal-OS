import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { requireUserSession } from "@/lib/auth/server";
import { dailyContext } from "@/features/daily/context";
import { civilDate } from "@/features/daily/domain";
import { readConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { calendarWriteChoices } from "@/features/calendar/write-service";
import { eventTicket } from "@/features/calendar/write-ticket";
import { CalendarEventForm, CalendarWriteAuthorization } from "@/features/calendar/components/event-form";
export const metadata = { title: "Novo evento Google" };
export default async function NewCalendarEvent({ searchParams }: { searchParams: Promise<{ calendarId?: string; date?: string }> }) {
  const current = await requireUserSession(), { db, userId, timezone, today } = await dailyContext(), query = await searchParams, { config } = readConfig();
  const date = civilDate.safeParse(query.date).data ?? today;
  let choices: Awaited<ReturnType<typeof calendarWriteChoices>> | null = null, error = "";
  if (config) { try { choices = await calendarWriteChoices(db, config, userId); } catch (e) { error = e instanceof DomainError ? e.message : "Não foi possível consultar seus calendários."; } }
  const calendar = choices?.calendars.find(item => item.calendarId === query.calendarId);
  return <><PageHeader><div><p className="eyebrow">Google Calendar</p><h1>Novo evento</h1></div><ActionLink  href="/calendar">Voltar à agenda</ActionLink></PageHeader>
    {error ? <p className="form-error" role="alert">{error}</p> : !choices?.authorized ? <section className="panel"><h2>Ativar edição do Google Calendar</h2><CalendarWriteAuthorization /></section> : !choices.calendars.length ? <section className="panel"><p>Escolha um calendário Google em que você tenha permissão de escrita.</p><Link prefetch={false} className="button quiet" href="/calendar?provider=google&manage=1">Escolher calendários</Link></section> : !calendar ? <section className="panel"><form className="entry-form" action="/calendar/events/new"><input type="hidden" name="date" value={date} /><label>Calendário<select aria-label="Calendário" name="calendarId" required defaultValue=""><option value="">Escolher calendário</option>{choices.calendars.map(item => <option key={item.calendarId} value={item.calendarId}>{item.title}</option>)}</select></label><button className="button primary">Continuar</button></form></section> : <section className="panel"><PanelHeader><h2>{calendar.title}</h2><ActionLink  href={`/calendar/events/new?date=${date}`}>Trocar calendário</ActionLink></PanelHeader><p className="eyebrow">{timezone}</p><CalendarEventForm ticket={eventTicket(config!.BETTER_AUTH_SECRET, userId, current.session.id, { mode: "create", calendarId: calendar.calendarId, generation: choices.generation, version: choices.version, timezone })} initial={{ title: "", description: "", location: "", allDay: false, start: `${date}T09:00`, end: `${date}T10:00` }} editing={false} recurring={false} /></section>}
  </>;
}
