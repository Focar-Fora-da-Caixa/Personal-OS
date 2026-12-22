import { Panel } from "@/components/ui/panel";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { requireUserSession } from "@/lib/auth/server";
import { dailyContext } from "@/features/daily/context";
import { readConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { calendarWriteEnabled, readWritableEvent } from "@/features/calendar/write-service";
import { eventAddressSchema, eventDraft, type EventDraft } from "@/features/calendar/write-domain";
import { eventTicket } from "@/features/calendar/write-ticket";
import { CalendarEventForm, CalendarWriteAuthorization, DeleteCalendarEvent } from "@/features/calendar/components/event-form";
export const metadata = { title: "Editar evento Google" };
export default async function EditCalendarEvent({ searchParams }: { searchParams: Promise<{ calendarId?: string; eventId?: string; notice?: string }> }) {
  const current = await requireUserSession(), { db, userId, timezone } = await dailyContext(), query = await searchParams, { config } = readConfig();
  const address = eventAddressSchema.safeParse(query);
  let draft: EventDraft | null = null;
  let loaded: Awaited<ReturnType<typeof readWritableEvent>> | null = null, authorize = false, error = "";
  try {
    if (!config || !address.success) throw new DomainError("Evento indisponível. Volte à agenda para selecionar um compromisso.");
    authorize = !await calendarWriteEnabled(db, userId);
    if (!authorize) { loaded = await readWritableEvent(db, config, userId, address.data.calendarId, address.data.eventId); draft = eventDraft(loaded.event, timezone); }
  } catch (e) { error = e instanceof DomainError ? e.message : "Não foi possível carregar este evento."; }
  const ticket = loaded && config && address.success ? eventTicket(config.BETTER_AUTH_SECRET, userId, current.session.id, { mode: "edit", ...address.data, etag: loaded.event.etag, generation: loaded.generation, version: loaded.version, timezone, original: { start: loaded.event.start, end: loaded.event.end } }) : "";
  return <><PageHeader><div><p className="eyebrow">Google Calendar</p><h1>Editar evento</h1></div><ActionLink  href="/calendar">Voltar à agenda</ActionLink></PageHeader>
    {query.notice === "saved" && <FormMessage tone="success" role="status">Evento salvo no Google Calendar.</FormMessage>}
    {error ? <Panel><FormMessage tone="error" role="alert">{error}</FormMessage></Panel> : authorize ? <Panel><h2>Ativar edição do Google Calendar</h2><CalendarWriteAuthorization /></Panel> : loaded && <Panel><PanelHeader><h2>{loaded.calendars.find(item => item.calendarId === query.calendarId)?.title}</h2><span className="eyebrow">{timezone}</span></PanelHeader><CalendarEventForm key={loaded.event.etag} ticket={ticket} initial={draft!} editing recurring={!!loaded.event.recurringEventId} /><DeleteCalendarEvent ticket={ticket} recurring={!!loaded.event.recurringEventId} /></Panel>}
  </>;
}
