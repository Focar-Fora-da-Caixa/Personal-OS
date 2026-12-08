import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { assertEditableEvent, eventDraft, eventPayload, type GoogleEvent, type EventDraft } from "../../src/features/calendar/write-domain";
import { eventTicket, readEventTicket } from "../../src/features/calendar/write-ticket";
import { createGoogleEvent, deleteGoogleEvent, patchGoogleEvent } from "../../src/features/calendar/write-api";
import { CalendarApiError } from "../../src/features/calendar/api";
import { hasCalendarScopes, hasCalendarWriteScope, CALENDAR_SCOPES, CALENDAR_WRITE_SCOPE } from "../../src/features/calendar/provider";
const event: GoogleEvent = { id: "event_123", etag: '"v1"', summary: "Evento de teste", organizer: { self: true }, start: { dateTime: "2026-12-07T09:00:30-03:00" }, end: { dateTime: "2026-12-07T10:00:30-03:00" } };
const draft: EventDraft = { title: "Evento de teste", description: "", location: "", allDay: false, start: "2026-12-07T09:00", end: "2026-12-07T10:00" };
test("Calendar write: optional scopes preserve read grants and accept the stronger grant", () => {
  assert.equal(hasCalendarScopes(CALENDAR_SCOPES), true); assert.equal(hasCalendarWriteScope(CALENDAR_SCOPES), false);
  assert.equal(hasCalendarScopes([CALENDAR_SCOPES[0], CALENDAR_WRITE_SCOPE]), true); assert.equal(hasCalendarWriteScope([CALENDAR_WRITE_SCOPE]), true); assert.equal(hasCalendarScopes([CALENDAR_WRITE_SCOPE]), false);
});
test("Calendar write: all-day inclusive end, invalid ranges and wall-clock DST validation", () => {
  const all = eventPayload({ ...draft, allDay: true, start: "2026-12-31", end: "2027-01-02" }, "America/Sao_Paulo");
  assert.deepEqual(all.start, { date: "2026-12-31" }); assert.deepEqual(all.end, { date: "2027-01-03" });
  for (const start of ["2026-03-08T02:30", "2026-11-01T01:30"]) assert.throws(() => eventPayload({ ...draft, start, end: start.slice(0, 10) + "T04:00" }, "America/New_York"));
  assert.throws(() => eventPayload({ ...draft, end: draft.start }, "America/Sao_Paulo"));
  assert.throws(() => eventPayload({ ...draft, start: "2026-02-30T09:00" }, "America/Sao_Paulo"));
  assert.throws(() => eventPayload({ ...draft, allDay: true, start: "2026-12-07", end: "2026-12-06" }, "America/Sao_Paulo"));
});
test("Calendar write: unchanged seconds and repeated-hour offsets survive text-only edits", () => {
  const original = eventDraft(event, "America/Sao_Paulo"), payload = eventPayload({ ...original, title: "Novo título" }, "America/Sao_Paulo", event);
  assert.match(payload.start.dateTime!, /09:00:30/); assert.match(payload.end.dateTime!, /10:00:30/);
  const repeated = { ...event, start: { dateTime: "2026-11-01T01:30:00-04:00" }, end: { dateTime: "2026-11-01T01:45:00-05:00" } };
  const body = eventPayload(eventDraft(repeated, "America/New_York"), "America/New_York", repeated);
  assert.equal(Date.parse(body.end.dateTime!) - Date.parse(body.start.dateTime!), 75 * 60000);
});
test("Calendar write: participant events, series masters, special and locked events are protected", () => {
  assert.doesNotThrow(() => assertEditableEvent(event)); assert.doesNotThrow(() => assertEditableEvent({ ...event, recurringEventId: "series" }));
  for (const change of [{ summary: "x".repeat(241) }, { attendees: [{}] }, { attendeesOmitted: true }, { recurrence: ["RRULE:FREQ=DAILY"] }, { eventType: "birthday" }, { locked: true }, { organizer: { self: false } }, { status: "cancelled" }]) assert.throws(() => assertEditableEvent({ ...event, ...change }));
});
test("Calendar write: tickets bind owner, session, target and expiry", () => {
  const secret = "calendar-ticket-test".repeat(4), token = eventTicket(secret, "owner", "session", { mode: "create", calendarId: "cal", generation: 1, version: 1, timezone: "UTC" });
  assert.equal(readEventTicket(secret, "owner", "session", token).calendarId, "cal");
  assert.throws(() => readEventTicket(secret, "stranger", "session", token)); assert.throws(() => readEventTicket(secret, "owner", "other", token)); assert.throws(() => readEventTicket(secret, "owner", "session", token + "x"));
  const now = Date.now; try { Date.now = () => now() + 3 * 3600000; assert.throws(() => readEventTicket(secret, "owner", "session", token)); } finally { Date.now = now; }
});
test("Calendar write API: stable create ID, verified 409 retry and no automatic retry of unknown outcomes", async () => {
  const id = randomUUID(), payload = eventPayload(draft, "America/Sao_Paulo"); let stored: Record<string, unknown> | null = null, calls = 0;
  const transport: typeof fetch = async (input, options) => {
    const url = new URL(String(input)); assert.equal(url.origin, "https://www.googleapis.com"); assert.equal(options?.redirect, "error"); calls++;
    if (options?.method === "POST") { assert.equal(url.searchParams.get("sendUpdates"), "none"); if (stored) return new Response(null, { status: 409 }); stored = { ...JSON.parse(String(options.body)), etag: '"v1"', organizer: { self: true } }; }
    return Response.json(stored);
  };
  const first = await createGoogleEvent("token", "CaseSensitive@calendar", id, payload, transport);
  const retried = await createGoogleEvent("token", "CaseSensitive@calendar", id, payload, transport);
  assert.equal(first!.id, id.replaceAll("-", "")); assert.equal(retried!.id, first!.id); assert.equal(calls, 3);
  await assert.rejects(createGoogleEvent("token", "CaseSensitive@calendar", id, { ...payload, summary: "Mudou depois do envio" }, transport));
  let attempts = 0; await assert.rejects(createGoogleEvent("token", "cal", randomUUID(), payload, async () => { attempts++; return new Response(null, { status: 503 }); })); assert.equal(attempts, 1);
});
test("Calendar write API: PATCH and DELETE require the reviewed etag and preserve unrelated fields", async () => {
  const payload = eventPayload(draft, "America/Sao_Paulo"), methods: string[] = [];
  const transport: typeof fetch = async (_input, options) => {
    assert.equal(new Headers(options?.headers).get("If-Match"), '"v1"'); methods.push(options!.method!);
    if (options?.method === "DELETE") return new Response(null, { status: 204 });
    const body = JSON.parse(String(options?.body)); assert.equal("attendees" in body, false); assert.equal("recurrence" in body, false); assert.equal("reminders" in body, false);
    assert.equal(body.start.date, null); assert.equal(body.end.date, null);
    delete body.start.date; delete body.end.date;
    return Response.json({ ...event, ...body, etag: '"v2"' });
  };
  await patchGoogleEvent("token", "cal", event.id, event.etag, payload, transport); await deleteGoogleEvent("token", "cal", event.id, event.etag, transport); assert.deepEqual(methods, ["PATCH", "DELETE"]);
  const allDay = eventPayload({ ...draft, allDay: true, start: "2026-12-07", end: "2026-12-08" }, "America/Sao_Paulo");
  await patchGoogleEvent("token", "cal", event.id, event.etag, allDay, async (_url, options) => {
    const body = JSON.parse(String(options?.body)); assert.equal(body.start.dateTime, null); assert.equal(body.end.dateTime, null); assert.equal(body.start.timeZone, null);
    return Response.json({ ...event, ...allDay, etag: '\"v2\"' });
  });
  await assert.rejects(patchGoogleEvent("token", "cal", event.id, event.etag, payload, async () => new Response(null, { status: 412 })), error => error instanceof CalendarApiError && error.status === 412);
});
