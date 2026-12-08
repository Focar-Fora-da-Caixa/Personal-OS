import { z } from "zod";
import { DateTime } from "luxon";
import { civilDate } from "@/features/daily/domain";
import { DomainError } from "@/lib/domain-error";
import { eventSchema } from "./domain";

const boundedPoint = z.object({ date: z.string().max(10).optional(), dateTime: z.string().max(100).optional(), timeZone: z.string().max(100).optional() });
export const googleEventSchema = eventSchema.extend({
  id: z.string().min(1).max(1024), etag: z.string().regex(/^(?:W\/)?"[^"\r\n]{1,250}"$/),
  start: boundedPoint.optional(), end: boundedPoint.optional(),
  description: z.string().max(20000).optional(), location: z.string().max(500).optional(),
  eventType: z.string().optional(), locked: z.boolean().optional(), attendeesOmitted: z.boolean().optional(),
  attendees: z.array(z.unknown()).max(2500).optional(), recurrence: z.array(z.string()).optional(), recurringEventId: z.string().optional(),
  organizer: z.object({ self: z.boolean().optional() }).optional(),
  extendedProperties: z.object({ private: z.record(z.string(), z.string()).optional() }).optional(),
});
export type GoogleEvent = z.infer<typeof googleEventSchema>;
export const eventDraftSchema = z.object({ title: z.string().trim().min(1).max(240), description: z.string().max(20000), location: z.string().trim().max(500), allDay: z.boolean(), start: z.string().min(10).max(16), end: z.string().min(10).max(16) });
export type EventDraft = z.infer<typeof eventDraftSchema>;
export const eventAddressSchema = z.object({ calendarId: z.string().min(1).max(1024), eventId: z.string().regex(/^[A-Za-z0-9_-]{1,1024}$/) });
export function assertEditableEvent(event: GoogleEvent) {
  if ((event.summary?.trim().length ?? 0) > 240) throw new DomainError("Este título ultrapassa o limite de edição no app. Edite o evento no Google Calendar.");
  if (event.status === "cancelled") throw new DomainError("Este evento foi excluído. Volte à agenda para atualizar.");
  if (event.locked || (event.eventType && event.eventType !== "default") || event.organizer?.self !== true || event.attendeesOmitted || event.attendees?.length || event.recurrence?.length) {
    throw new DomainError("Edite este evento no Google Calendar. Aqui você pode alterar eventos comuns sem convidados e ocorrências individuais.");
  }
  if (!event.start || !event.end) throw new DomainError("Este evento não tem um período válido.");
}
export function eventDraft(event: GoogleEvent, timezone: string): EventDraft {
  const allDay = !!event.start?.date && !!event.end?.date;
  const local = (value?: string) => DateTime.fromISO(value ?? "", { setZone: true }).setZone(timezone).toFormat("yyyy-MM-dd'T'HH:mm");
  return eventDraftSchema.parse({ title: event.summary?.trim() || "Sem título", description: event.description ?? "", location: event.location ?? "", allDay,
    start: allDay ? event.start!.date : local(event.start?.dateTime), end: allDay ? DateTime.fromISO(event.end!.date!).minus({ days: 1 }).toISODate() : local(event.end?.dateTime) });
}
export type EventPeriod = Pick<GoogleEvent, "start" | "end">;
export function eventPayload(input: EventDraft, timezone: string, original?: EventPeriod) {
  const draft = eventDraftSchema.parse(input);
  if (draft.allDay) {
    const start = civilDate.parse(draft.start), inclusiveEnd = civilDate.parse(draft.end);
    if (inclusiveEnd < start) throw new DomainError("O término precisa ser igual ou posterior ao início.");
    return { summary: draft.title, description: draft.description, location: draft.location, start: { date: start }, end: { date: DateTime.fromISO(inclusiveEnd).plus({ days: 1 }).toISODate()! } };
  }
  const parse = (value: string, previous?: EventPeriod["start"]) => {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !civilDate.safeParse(value.slice(0, 10)).success) throw new DomainError("Confira as datas e os horários.");
    // Unchanged timestamps retain their offset and seconds, including a repeated DST hour.
    if (previous?.dateTime) {
      const exact = DateTime.fromISO(previous.dateTime, { setZone: true }).setZone(timezone);
      if (exact.isValid && exact.toFormat("yyyy-MM-dd'T'HH:mm") === value) return exact;
    }
    const date = DateTime.fromISO(value, { zone: timezone });
    if (!date.isValid || date.toFormat("yyyy-MM-dd'T'HH:mm") !== value) throw new DomainError("Este horário não existe no fuso escolhido. Confira a mudança de horário de verão.");
    if (date.getPossibleOffsets().length > 1) throw new DomainError("Este horário ocorre duas vezes neste fuso. Escolha outro horário ou ajuste o evento no Google Calendar.");
    return date;
  };
  const start = parse(draft.start, original?.start), end = parse(draft.end, original?.end);
  if (end.toMillis() <= start.toMillis()) throw new DomainError("O término precisa ser posterior ao início.");
  return { summary: draft.title, description: draft.description, location: draft.location, start: { dateTime: start.toISO()!, timeZone: timezone }, end: { dateTime: end.toISO()!, timeZone: timezone } };
}
