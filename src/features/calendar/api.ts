import { z } from "zod";
import { eventSchema, calendarEvent, type calendarWindow } from "./domain";

export class CalendarApiError extends Error {
  constructor(public status: number) { super("Calendar request failed"); }
}
export type CalendarSource = { calendarId: string; title: string; color: string | null; readable: boolean; writable?: boolean };
const sourceSchema = z.object({ id: z.string().min(1).max(1024), summary: z.string().optional(), summaryOverride: z.string().optional(), backgroundColor: z.string().optional(), accessRole: z.string().optional(), deleted: z.boolean().optional() });
const sourcesPage = z.object({ items: z.array(sourceSchema).max(250).optional(), nextPageToken: z.string().max(4096).optional() });
const eventsPage = z.object({ items: z.array(eventSchema).max(250).optional(), nextPageToken: z.string().max(4096).optional() });
export async function boundedJson(response: Response) {
  if (!response.body || Number(response.headers.get("content-length")) > 2_000_000) { await response.body?.cancel(); throw new CalendarApiError(502); }
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.length; if (size > 2_000_000) throw new CalendarApiError(502); chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } finally { await reader.cancel().catch(() => {}); }
}
export type CalendarFetch = typeof fetch;
export async function calendarRequest(path: string, query: URLSearchParams, token: string, transport: CalendarFetch, deadline: number) {
  const url = new URL(`https://www.googleapis.com/calendar/v3/${path}`); url.search = query.toString();
  for (let attempt = 0; attempt < 2; attempt++) {
    if (Date.now() >= deadline) throw new CalendarApiError(504);
    const response = await transport(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(Math.max(1, Math.min(10_000, deadline - Date.now()))) });
    if (response.ok) return boundedJson(response);
    let status = response.status;
    if (status === 403) {
      // Google also reports per-user rate limits as HTTP 403. Inspect codes only.
      const rateError = z.object({ error: z.object({ errors: z.array(z.object({ reason: z.string() })).optional(), status: z.string().optional() }) });
      const body = rateError.safeParse(await boundedJson(response).catch(() => null));
      if (body.success && (body.data.error.status === "RESOURCE_EXHAUSTED" || body.data.error.errors?.some(e => ["rateLimitExceeded", "userRateLimitExceeded", "dailyLimitExceeded"].includes(e.reason)))) status = 429;
    } else await response.body?.cancel();
    if (attempt === 0 && [429, 500, 502, 503, 504].includes(status)) { await new Promise(r => setTimeout(r, 250 + Math.random() * 250)); continue; }
    throw new CalendarApiError(status);
  }
  throw new CalendarApiError(503);
}
export async function listCalendars(token: string, transport: CalendarFetch = fetch): Promise<CalendarSource[]> {
  const items: CalendarSource[] = []; let next: string | undefined; const seen = new Set<string>(); const deadline = Date.now() + 20_000;
  for (let page = 0; page < 8; page++) {
    const query = new URLSearchParams({ maxResults: "250", showDeleted: "false" }); if (next) query.set("pageToken", next);
    const data = sourcesPage.parse(await calendarRequest("users/me/calendarList", query, token, transport, deadline));
    for (const c of data.items ?? []) if (!c.deleted) items.push({ calendarId: c.id, title: (c.summaryOverride || c.summary || "Calendário").slice(0, 240),
      color: /^#[0-9a-f]{6}$/i.test(c.backgroundColor ?? "") ? c.backgroundColor! : null, readable: ["reader", "writer", "owner"].includes(c.accessRole ?? ""), writable: ["writer", "owner"].includes(c.accessRole ?? "") });
    next = data.nextPageToken; if (!next) return items;
    if (seen.has(next)) throw new CalendarApiError(502); seen.add(next);
  }
  throw new CalendarApiError(413);
}
export async function listEvents(token: string, calendarId: string, window: ReturnType<typeof calendarWindow>, transport: CalendarFetch = fetch) {
  const events: NonNullable<ReturnType<typeof calendarEvent>>[] = []; let next: string | undefined; const seen = new Set<string>(); const deadline = Date.now() + 20_000;
  for (let page = 0; page < 8; page++) {
    const query = new URLSearchParams({ maxResults: "250", timeMin: window.timeMin, timeMax: window.timeMax, timeZone: window.timezone, singleEvents: "true", showDeleted: "false", orderBy: "startTime" });
    if (next) query.set("pageToken", next);
    const data = eventsPage.parse(await calendarRequest(`calendars/${encodeURIComponent(calendarId)}/events`, query, token, transport, deadline));
    for (const event of data.items ?? []) { const item = calendarEvent(event, window, calendarId); if (item?.days.length) events.push(item); }
    next = data.nextPageToken; if (!next) return events;
    if (seen.has(next)) throw new CalendarApiError(502); seen.add(next);
  }
  throw new CalendarApiError(413);
}
