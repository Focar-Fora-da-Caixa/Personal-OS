import { CalendarApiError, boundedJson, calendarRequest, type CalendarFetch } from "./api";
import { googleEventSchema } from "./write-domain";
import { digest } from "./crypto";
import type { eventPayload } from "./write-domain";
import { DomainError } from "@/lib/domain-error";

const path = (calendar: string, event?: string) => `calendars/${encodeURIComponent(calendar)}/events${event ? "/" + encodeURIComponent(event) : ""}`;
export async function getGoogleEvent(token: string, calendar: string, event: string, transport: CalendarFetch = fetch) {
  return googleEventSchema.parse(await calendarRequest(path(calendar, event), new URLSearchParams(), token, transport, Date.now() + 10000));
}
async function write(method: "POST" | "PATCH" | "DELETE", token: string, calendar: string, event: string | undefined, body: unknown, etag: string | undefined, transport: CalendarFetch) {
  const url = new URL(`https://www.googleapis.com/calendar/v3/${path(calendar, event)}`); url.searchParams.set("sendUpdates", "none");
  const response = await transport(url, { method, headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(etag ? { "If-Match": etag } : {}) }, body: body ? JSON.stringify(body) : undefined, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) { await response.body?.cancel(); throw new CalendarApiError(response.status); }
  if (method === "DELETE") { await response.body?.cancel(); return null; }
  return googleEventSchema.parse(await boundedJson(response));
}
export async function createGoogleEvent(token: string, calendar: string, requestId: string, payload: ReturnType<typeof eventPayload>, transport: CalendarFetch = fetch) {
  const id = requestId.replaceAll("-", ""), fingerprint = digest(JSON.stringify(payload));
  try { return await write("POST", token, calendar, undefined, { ...payload, id, extendedProperties: { private: { personalOsRequest: requestId, personalOsFingerprint: fingerprint } } }, undefined, transport); }
  catch (error) {
    if (!(error instanceof CalendarApiError) || error.status !== 409) throw error;
    const existing = await getGoogleEvent(token, calendar, id, transport);
    if (existing.extendedProperties?.private?.personalOsRequest !== requestId || existing.extendedProperties.private.personalOsFingerprint !== fingerprint || existing.status === "cancelled") throw new DomainError("Este envio já existe com outros dados. Volte à agenda e confira antes de criar outro evento.");
    return existing;
  }
}
export async function patchGoogleEvent(token: string, calendar: string, event: string, etag: string, payload: ReturnType<typeof eventPayload>, transport: CalendarFetch = fetch) {
  // Google merges nested points: explicitly clear the other timing representation.
  const point = (value: typeof payload.start) => value.date ? { ...value, dateTime: null, timeZone: null } : { ...value, date: null };
  return write("PATCH", token, calendar, event, { ...payload, start: point(payload.start), end: point(payload.end) }, etag, transport);
}
export async function deleteGoogleEvent(token: string, calendar: string, event: string, etag: string, transport: CalendarFetch = fetch) { await write("DELETE", token, calendar, event, undefined, etag, transport); }
