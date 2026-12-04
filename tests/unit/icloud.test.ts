import assert from "node:assert/strict";
import { test } from "node:test";
import { appleTransport, appleUrl, createICloudProvider, ICloudError, icloudInput } from "../../src/features/calendar/icloud/provider";
import { parseExpandedEvents } from "../../src/features/calendar/icloud/ical";
import { calendarWindow } from "../../src/features/calendar/domain";
const calendar = (content: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${content}\r\nEND:VCALENDAR\r\n`;
const event = (id: string, content: string) => `BEGIN:VEVENT\r\nUID:${id}\r\n${content}\r\nEND:VEVENT`;
const window = calendarWindow("2026-12-04", "America/Sao_Paulo", 1);
const multi = (items: string) => `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/">${items}</d:multistatus>`;
const row = (href: string, props: string) => `<d:response><d:href>${href}</d:href><d:propstat><d:prop>${props}</d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>`;
const xml = (body: string) => new Response(body, { status: 207, headers: { "Content-Type": "application/xml" } });

test("iCloud transport confines credentials to Apple, preserves read redirects and bounds XML", async () => {
  for (const url of ["http://caldav.icloud.com/", "https://evil.example/", "https://caldav.icloud.com.evil.example/", "https://caldav.icloud.com:8443/", "https://u:p@caldav.icloud.com/", "https://127.0.0.1/"]) assert.throws(() => appleUrl(url));
  assert.equal(appleUrl("https://p74-caldav.icloud.com/123/calendars/").hostname, "p74-caldav.icloud.com");
  let count = 0;
  const guarded = appleTransport("owner@example.com", "aaaa-bbbb-cccc-dddd", async (url, init) => {
    assert.equal(init?.redirect, "manual"); assert.equal(init?.method, "PROPFIND"); assert.equal(init?.cache, "no-store");
    assert.equal(new Headers(init.headers).get("authorization"), `Basic ${Buffer.from("owner@example.com:aaaa-bbbb-cccc-dddd").toString("base64")}`);
    return ++count === 1 ? new Response(null, { status: 307, headers: { Location: "https://p74-caldav.icloud.com/123/principal/" } }) : xml(multi(""));
  });
  assert.equal((await guarded.fetch("https://caldav.icloud.com/", { method: "PROPFIND" })).url, "https://p74-caldav.icloud.com/123/principal/"); assert.equal(count, 2);
  await assert.rejects(guarded.fetch("https://caldav.icloud.com/", { method: "DELETE" }), ICloudError);
  let leaks = 0;
  await assert.rejects(appleTransport("owner", "password", async () => { leaks++; return new Response(null, { status: 301, headers: { Location: "https://evil.example/" } }); }).fetch("https://caldav.icloud.com/", { method: "PROPFIND" }), ICloudError); assert.equal(leaks, 1);
  await assert.rejects(appleTransport("o", "p", async () => xml('<!DOCTYPE a [<!ENTITY x "x">]><x/>')).fetch("https://caldav.icloud.com/", { method: "PROPFIND" }), ICloudError);
  await assert.rejects(appleTransport("o", "p", async () => new Response("x", { headers: { "Content-Length": "2000001" } })).fetch("https://caldav.icloud.com/", { method: "PROPFIND" }), ICloudError);
  await assert.rejects(appleTransport("o", "p", async () => new Response(null, { status: 401 })).fetch("https://caldav.icloud.com/", { method: "PROPFIND" }), e => e instanceof ICloudError && e.kind === "credentials");
  assert.equal(icloudInput.safeParse({ email: "owner@example.com", password: "principal-password", version: 0 }).success, false);
});

test("Expanded iCalendar preserves occurrences, canceled exceptions, floating and all-day times", () => {
  const body = calendar([
    event("daily", "RECURRENCE-ID:20261201T140000Z\r\nDTSTART:20261201T140000Z\r\nDTEND:20261201T150000Z\r\nSUMMARY:Original"),
    event("daily", "RECURRENCE-ID:20261202T140000Z\r\nDTSTART:20261202T160000Z\r\nDTEND:20261202T170000Z\r\nSUMMARY:Remarcado"),
    event("daily", "RECURRENCE-ID:20261203T140000Z\r\nSTATUS:CANCELLED\r\nDTSTART:20261203T140000Z\r\nDTEND:20261203T150000Z"),
    event("day", "DTSTART;VALUE=DATE:20261201\r\nDTEND;VALUE=DATE:20261203\r\nSUMMARY:Dois dias"),
    event("floating", "DTSTART:20261202T233000\r\nDTEND:20261203T010000\r\nSUMMARY:Noite"),
  ].join("\r\n"));
  const items = parseExpandedEvents([body], window, "private");
  assert.equal(parseExpandedEvents([calendar(event("instant", "DTSTART:20261202T140000Z\r\nSUMMARY:Instantâneo"))], window, "private")[0].time, "11:00");
  assert.equal(items.length, 4); assert.notEqual(items[0].key, items[1].key); assert.equal(items[1].time, "13:00");
  assert.deepEqual(items[2].days, ["2026-12-01", "2026-12-02"]); assert.equal(items[2].allDay, true);
  assert.equal(items[3].time, "23:30"); assert.deepEqual(items[3].days, ["2026-12-02", "2026-12-03"]);
  assert.throws(() => parseExpandedEvents([calendar(event("unexpanded", "DTSTART:20261201T140000Z\r\nDTEND:20261201T150000Z\r\nRRULE:FREQ=DAILY"))], window, "private"));
  assert.equal(parseExpandedEvents([body, body], window, "private").length, 4);
});

test("Real tsdav discovery and REPORT request expanded VEVENTs from the selected collection", async () => {
  const calls: string[] = [];
  let broken = false;
  const provider = createICloudProvider(async (input, init) => {
    const url = new URL(String(input)), body = String(init?.body ?? ""); calls.push(`${init?.method} ${url.pathname}`);
    assert.equal(url.hostname, "caldav.icloud.com");
    assert.equal(new Headers(init?.headers).get("authorization"), `Basic ${Buffer.from("owner@example.com:aaaa-bbbb-cccc-dddd").toString("base64")}`);
    if (url.pathname === "/.well-known/caldav") return new Response(null, { status: 301, headers: { Location: "https://caldav.icloud.com/" } });
    if (body.includes("current-user-principal")) return xml(multi(row("/", "<d:current-user-principal><d:href>/123/principal/</d:href></d:current-user-principal>")));
    if (body.includes("calendar-home-set")) return xml(multi(row("/123/principal/", "<c:calendar-home-set><d:href>/123/calendars/</d:href></c:calendar-home-set>")));
    if (init?.method === "REPORT") {
      assert.ok(body.includes("expand")); assert.ok(body.includes('start="20261130T030000Z"')); assert.ok(body.includes('end="20261207T030000Z"')); assert.equal(url.pathname, "/123/calendars/personal/");
      return xml(multi(row("/123/calendars/personal/a.ics", broken ? "<d:getetag>etag</d:getetag>" : `<c:calendar-data><![CDATA[${calendar(event("unique", "DTSTART:20261202T140000Z\r\nDTEND:20261202T150000Z\r\nSUMMARY:Evento de teste"))}]]></c:calendar-data>`)));
    }
    if (url.pathname === "/123/calendars/") return xml(multi(row("/123/calendars/personal/", "<d:resourcetype><d:collection/><c:calendar/></d:resourcetype><d:displayname>Pessoal &amp; família</d:displayname><a:calendar-color>#002FA7FF</a:calendar-color><c:supported-calendar-component-set><c:comp name=\"VEVENT\"/></c:supported-calendar-component-set>")));
    return xml(multi(row("/", "<d:resourcetype><d:collection/></d:resourcetype>")));
  });
  const { credentials, calendars } = await provider.connect("owner@example.com", "aaaa-bbbb-cccc-dddd");
  assert.equal(credentials.homeUrl, "https://caldav.icloud.com/123/calendars/");
  assert.equal(calendars.length, 1); assert.equal(calendars[0].title, "Pessoal & família"); assert.equal(calendars[0].color, "#002FA7");
  assert.equal((await provider.events(credentials, calendars[0].calendarId, window))[0].title, "Evento de teste");
  const count = calls.length;
  await assert.rejects(provider.events(credentials, "https://caldav.icloud.com/999/calendars/other/", window)); assert.equal(calls.length, count);
  broken = true; await assert.rejects(provider.events(credentials, calendars[0].calendarId, window));
});
