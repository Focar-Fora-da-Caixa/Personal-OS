import { ActionButton } from "@/components/ui/action-button";
import { Form, Field, Select } from "@/components/ui/form-controls";
import { Panel } from "@/components/ui/panel";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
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
    {error ? <FormMessage tone="error" role="alert">{error}</FormMessage> : !choices?.authorized ? <Panel><h2>Ativar edição do Google Calendar</h2><CalendarWriteAuthorization /></Panel> : !choices.calendars.length ? <Panel><p>Escolha um calendário Google em que você tenha permissão de escrita.</p><ActionLink indicator={false} prefetch={false}  href="/calendar?provider=google&manage=1">Escolher calendários</ActionLink></Panel> : !calendar ? <Panel><Form action="/calendar/events/new"><input type="hidden" name="date" value={date} /><Field>Calendário<Select aria-label="Calendário" name="calendarId" required defaultValue=""><option value="">Escolher calendário</option>{choices.calendars.map(item => <option key={item.calendarId} value={item.calendarId}>{item.title}</option>)}</Select></Field><ActionButton variant="primary" type="submit">Continuar</ActionButton></Form></Panel> : <Panel><PanelHeader><h2>{calendar.title}</h2><ActionLink  href={`/calendar/events/new?date=${date}`}>Trocar calendário</ActionLink></PanelHeader><p className="eyebrow">{timezone}</p><CalendarEventForm ticket={eventTicket(config!.BETTER_AUTH_SECRET, userId, current.session.id, { mode: "create", calendarId: calendar.calendarId, generation: choices.generation, version: choices.version, timezone })} initial={{ title: "", description: "", location: "", allDay: false, start: `${date}T09:00`, end: `${date}T10:00` }} editing={false} recurring={false} /></Panel>}
  </>;
}
