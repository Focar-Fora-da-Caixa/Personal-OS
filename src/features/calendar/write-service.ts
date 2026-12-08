import "server-only";
import { and, eq, gt } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import type { AppConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { calendarToken, selectedCalendars, invalidateAccess, type Database } from "./repository";
import { hasCalendarWriteScope } from "./provider";
import { listCalendars, CalendarApiError, type CalendarFetch } from "./api";
import { googleRead } from "./service";
import { assertEditableEvent, eventPayload, type EventDraft } from "./write-domain";
import { readEventTicket } from "./write-ticket";
import { createGoogleEvent, deleteGoogleEvent, getGoogleEvent, patchGoogleEvent } from "./write-api";

const changed = () => new DomainError("A conexão ou a seleção de calendários mudou. Reabra o formulário para continuar.");
export async function calendarWriteEnabled(db: Database, userId: string) {
  const [connection] = await db.select({ state: s.googleConnections.state, scopes: s.googleConnections.scopes }).from(s.googleConnections).where(eq(s.googleConnections.userId, userId));
  return !!connection && connection.state === "active" && hasCalendarWriteScope(connection.scopes);
}
export async function calendarWriteChoices(db: Database, config: AppConfig, userId: string, transport: CalendarFetch = fetch) {
  const unavailable = { authorized: false, calendars: [], generation: 0, version: 0 };
  if (!await calendarWriteEnabled(db, userId)) return unavailable;
  const selected = await selectedCalendars(db, userId);
  const read = await googleRead(db, config, userId, token => listCalendars(token, transport));
  if (!await calendarWriteEnabled(db, userId)) return unavailable;
  return { authorized: true, calendars: read.data.filter(calendar => calendar.writable && selected.some(item => item.calendarId === calendar.calendarId)), generation: read.generation, version: read.version };
}
export async function readWritableEvent(db: Database, config: AppConfig, userId: string, calendar: string, event: string, transport: CalendarFetch = fetch) {
  const choices = await calendarWriteChoices(db, config, userId, transport);
  if (!choices.authorized || !choices.calendars.some(item => item.calendarId === calendar)) throw new DomainError("Autorize a edição e escolha um calendário Google em que você possa gravar.");
  const read = await googleRead(db, config, userId, token => getGoogleEvent(token, calendar, event, transport));
  if (read.generation !== choices.generation || read.version !== choices.version) throw changed();
  assertEditableEvent(read.data);
  return { ...choices, event: read.data };
}
export async function saveGoogleCalendarEvent(db: Database, config: AppConfig, userId: string, sessionId: string, timezone: string, encrypted: unknown, draft: EventDraft | null, remove = false, transport: CalendarFetch = fetch) {
  const ticket = readEventTicket(config.BETTER_AUTH_SECRET, userId, sessionId, encrypted);
  if (ticket.timezone !== timezone) throw new DomainError("Seu fuso mudou. Reabra o formulário para conferir os horários.");
  if (remove && ticket.mode !== "edit") throw changed();
  const payload = !remove && draft ? eventPayload(draft, timezone, ticket.original) : null;
  if (!remove && !payload) throw new DomainError("Confira os dados do evento.");
  const choices = await calendarWriteChoices(db, config, userId, transport);
  if (!choices.authorized) throw new DomainError("Autorize a criação e edição de eventos Google para continuar.");
  if (!choices.calendars.some(item => item.calendarId === ticket.calendarId) || choices.generation !== ticket.generation || choices.version !== ticket.version) throw changed();
  const grant = await calendarToken(db, config, userId);
  if (grant.generation !== ticket.generation || grant.version !== ticket.version) throw changed();
  try {
    if (ticket.mode === "edit") {
      const current = await getGoogleEvent(grant.token, ticket.calendarId, ticket.eventId!, transport);
      assertEditableEvent(current);
      if (current.etag !== ticket.etag) throw new DomainError("Este evento mudou no Google. Reabra o evento para conferir a versão atual; seus campos foram preservados.");
    }
    // Bound remote write under the connection/session locks. Disconnect and selection
    // changes wait for this operation; no stale form can write after they complete.
    return await db.transaction(async tx => {
      const [connection] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
      const [session] = await tx.select({ id: s.session.id }).from(s.session).where(and(eq(s.session.id, sessionId), eq(s.session.userId, userId), gt(s.session.expiresAt, new Date()))).for("update");
      if (!session || !connection || connection.state !== "active" || connection.generation !== ticket.generation || connection.version !== ticket.version || !hasCalendarWriteScope(connection.scopes)) throw changed();
      const selected = await tx.select({ id: s.googleCalendarSelections.calendarId }).from(s.googleCalendarSelections).where(and(eq(s.googleCalendarSelections.connectionId, connection.id), eq(s.googleCalendarSelections.calendarId, ticket.calendarId)));
      if (!selected.length) throw changed();
      if (remove) { await deleteGoogleEvent(grant.token, ticket.calendarId, ticket.eventId!, ticket.etag!, transport); return { id: ticket.eventId!, calendarId: ticket.calendarId, removed: true }; }
      const result = ticket.mode === "create" ? await createGoogleEvent(grant.token, ticket.calendarId, ticket.requestId, payload!, transport) : await patchGoogleEvent(grant.token, ticket.calendarId, ticket.eventId!, ticket.etag!, payload!, transport);
      if (!result) throw new Error("Missing event response");
      return { id: result.id, calendarId: ticket.calendarId, removed: false };
    });
  } catch (error) {
    if (error instanceof DomainError) throw error;
    if (error instanceof CalendarApiError) {
      if (error.status === 401) { await invalidateAccess(db, userId, grant.generation); throw new DomainError("O Google recusou a autorização. Tente novamente ou reconecte o calendário."); }
      if (error.status === 412) throw new DomainError("Este evento mudou no Google. Reabra o evento antes de salvar novamente.");
      if ([404, 410].includes(error.status)) throw new DomainError("O evento não está mais disponível. Volte à agenda para conferir.");
      if (error.status === 403) throw new DomainError("Sem permissão para alterar este calendário. Confira o compartilhamento e a autorização Google.");
    }
    throw new DomainError("Não foi possível confirmar a alteração no Google. Mantenha este formulário e tente novamente; ao criar, o mesmo envio evita duplicação.");
  }
}
