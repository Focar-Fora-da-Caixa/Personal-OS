import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { calendarWriteChoices, saveGoogleCalendarEvent } from "../../src/features/calendar/write-service";
import { eventTicket } from "../../src/features/calendar/write-ticket";
import { CALENDAR_SCOPES, CALENDAR_WRITE_SCOPE } from "../../src/features/calendar/provider";
import { credentialContext, seal, digest } from "../../src/features/calendar/crypto";
import { beginAuthorization, finishAuthorizationWithReturn, disconnectCalendar } from "../../src/features/calendar/repository";
import type { EventDraft } from "../../src/features/calendar/write-domain";

test("Calendar write: grants, owner/session/selection isolation, conflicts, ambiguous retries and disconnect ordering", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 }), db = drizzle({ client, schema: s, mode: "default" });
  const owner = randomUUID(), stranger = randomUUID(), session = randomUUID(), connection = randomUUID();
  const config = { BETTER_AUTH_URL: "https://personal.example", BETTER_AUTH_SECRET: "calendar-write-integration-secret".repeat(3), GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret" };
  const draft: EventDraft = { title: "Evento de integração", location: "", description: "", allDay: false, start: "2026-12-07T09:00", end: "2026-12-07T10:00" };
  const events = new Map<string, Record<string, unknown>>(); let writes = 0, role = "owner", ambiguous = false, forceConflict = false, held = false, release = () => {}, started = () => {};
  const transport: typeof fetch = async (input, options) => {
    const endpoint = new URL(String(input)), method = options?.method ?? "GET";
    assert.equal(endpoint.origin, "https://www.googleapis.com"); assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer write-access");
    if (endpoint.pathname.endsWith("/calendarList")) return Response.json({ items: [{ id: "selected-cal", summary: "Calendário", accessRole: role }, { id: "unselected-cal", summary: "Outro", accessRole: "owner" }] });
    const id = endpoint.pathname.split("/").at(-1)!;
    if (method === "GET") return events.has(id) ? Response.json(events.get(id)) : new Response(null, { status: 404 });
    writes++;
    if (held) { started(); await new Promise<void>(resolve => { release = resolve; }); }
    if (method === "POST") {
      const body = JSON.parse(String(options?.body)); if (events.has(body.id)) return new Response(null, { status: 409 });
      const created = { ...body, etag: '"v1"', organizer: { self: true } }; events.set(body.id, created);
      if (ambiguous) { ambiguous = false; throw new Error("Simulated lost response"); }
      return Response.json(created);
    }
    if (forceConflict || new Headers(options?.headers).get("If-Match") !== events.get(id)?.etag) return new Response(null, { status: 412 });
    if (method === "DELETE") { events.delete(id); return new Response(null, { status: 204 }); }
    const body = JSON.parse(String(options?.body));
    for (const key of ["start", "end"]) for (const field of Object.keys(body[key])) if (body[key][field] === null) delete body[key][field];
    const updated = { ...events.get(id), ...body, etag: '"v2"' }; events.set(id, updated); return Response.json(updated);
  };
  const makeTicket = (extra = {}) => eventTicket(config.BETTER_AUTH_SECRET, owner, session, { mode: "create", calendarId: "selected-cal", timezone: "America/Sao_Paulo", generation: 1, version: 1, ...extra });
  const save = (ticket: string, input: EventDraft | null = draft, remove = false) => saveGoogleCalendarEvent(db, config, owner, session, "America/Sao_Paulo", ticket, input, remove, transport);
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([owner, stranger].map(id => ({ id, name: "Calendar write integration", email: id + "@example.com", emailVerified: true })));
    await db.insert(s.account).values({ id: randomUUID(), userId: owner, providerId: "google", accountId: owner });
    await db.insert(s.session).values({ id: session, userId: owner, token: randomUUID(), expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleConnections).values({ id: connection, userId: owner, subject: owner, state: "active", generation: 1, version: 1, scopes: CALENDAR_SCOPES, accessToken: seal(config.BETTER_AUTH_SECRET, credentialContext(owner, connection, 1, "access"), "write-access"), expiresAt: new Date(Date.now() + 3600000) });
    await db.insert(s.googleCalendarSelections).values({ connectionId: connection, calendarId: "selected-cal", calendarKey: digest("selected-cal"), title: "Calendário" });
    assert.equal((await calendarWriteChoices(db, config, owner, transport)).authorized, false); await assert.rejects(save(makeTicket())); assert.equal(writes, 0);
    await db.update(s.googleConnections).set({ scopes: [CALENDAR_SCOPES[0], CALENDAR_WRITE_SCOPE] }).where(eq(s.googleConnections.id, connection));
    const choices = await calendarWriteChoices(db, config, owner, transport); assert.deepEqual(choices.calendars.map(c => c.calendarId), ["selected-cal"]);
    await assert.rejects(saveGoogleCalendarEvent(db, config, stranger, session, "America/Sao_Paulo", makeTicket(), draft, false, transport));
    await assert.rejects(saveGoogleCalendarEvent(db, config, owner, randomUUID(), "America/Sao_Paulo", makeTicket(), draft, false, transport));
    await assert.rejects(save(makeTicket({ calendarId: "unselected-cal" })));
    role = "reader"; await assert.rejects(save(makeTicket())); role = "owner";
    await db.update(s.googleConnections).set({ version: 2 }).where(eq(s.googleConnections.id, connection)); await assert.rejects(save(makeTicket())); await db.update(s.googleConnections).set({ version: 1 }).where(eq(s.googleConnections.id, connection)); assert.equal(writes, 0);
    await db.update(s.session).set({ expiresAt: new Date(0) }).where(eq(s.session.id, session)); await assert.rejects(save(makeTicket())); await db.update(s.session).set({ expiresAt: new Date(Date.now() + 3600000) }).where(eq(s.session.id, session)); assert.equal(writes, 0);
    const retry = makeTicket(); ambiguous = true; await assert.rejects(save(retry), /confirmar/); assert.equal(events.size, 1);
    const created = await save(retry); assert.equal(events.size, 1); await assert.rejects(save(retry, { ...draft, title: "Outro texto" })); assert.equal(events.size, 1);
    const resource = events.get(created.id)!;
    const edit = makeTicket({ mode: "edit", eventId: created.id, etag: '"v1"', original: { start: resource.start, end: resource.end } });
    forceConflict = true; await assert.rejects(save(edit), /mudou no Google/); forceConflict = false;
    await save(edit, { ...draft, title: "Atualizado" }); assert.equal(events.get(created.id)?.summary, "Atualizado");
    await assert.rejects(save(edit, null, true), /mudou no Google/);
    const removal = makeTicket({ mode: "edit", eventId: created.id, etag: '"v2"', original: { start: resource.start, end: resource.end } });
    await save(removal, null, true); assert.equal(events.size, 0);
    held = true; const entered = new Promise<void>(resolve => { started = resolve; }); const old = makeTicket(); const pending = save(old); await entered;
    let disconnected = false; const disconnecting = disconnectCalendar(db, owner).then(() => { disconnected = true; });
    try { await new Promise(resolve => setTimeout(resolve, 30)); assert.equal(disconnected, false); } finally { held = false; release(); }
    await pending; await disconnecting; const before = writes; await assert.rejects(save(old)); assert.equal(writes, before);
    let authorizationState = "";
    const provider = {
      async authorize(_config: typeof config, state: string) { authorizationState = state; return "https://accounts.google.com/o/oauth2/auth"; },
      async exchange() { return { accessToken: "write-access", refreshToken: "refresh-token", expiresIn: 3600, scopes: [CALENDAR_SCOPES[0], CALENDAR_WRITE_SCOPE], subject: owner, email: owner + "@example.com", emailVerified: true }; },
      async refresh() { return { accessToken: "write-access", expiresIn: 3600 }; },
    };
    await assert.rejects(beginAuthorization(db, config, owner, session, owner + "@example.com", provider, "https://evil.example"));
    await beginAuthorization(db, config, owner, session, owner + "@example.com", provider, "/calendar/events/new");
    assert.deepEqual(await finishAuthorizationWithReturn(db, config, owner, session, owner + "@example.com", new URLSearchParams({ state: authorizationState, code: "fixture" }), provider), { status: "connected", returnTo: "/calendar/events/new" });
    assert.equal((await calendarWriteChoices(db, config, owner, transport)).calendars.length, 0); // Disconnect cleared explicit selections.
    await assert.rejects(save(old)); assert.equal(writes, before);

  } finally {
    release();
    await db.delete(s.user).where(eq(s.user.id, owner)); await db.delete(s.user).where(eq(s.user.id, stranger)); await client.end();
  }
});
