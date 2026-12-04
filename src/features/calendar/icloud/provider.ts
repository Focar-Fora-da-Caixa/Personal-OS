import { createAccount, propfind, fetchCalendarObjects } from "tsdav";
import { z } from "zod";
import { parseExpandedEvents } from "./ical";
import type { CalendarSource } from "../api";
import type { calendarWindow } from "../domain";

export class ICloudError extends Error {
  constructor(public kind: "credentials" | "unavailable" | "limit" | "invalid") { super(`iCloud ${kind}`); }
}
export const icloudInput = z.object({ email: z.email().max(255).transform(v => v.trim().toLowerCase()), password: z.string().trim().regex(/^[a-z]{4}(?:-[a-z]{4}){3}$/i), version: z.coerce.number().int().nonnegative() });
export type ICloudCredentials = { email: string; password: string; homeUrl: string };
export function appleUrl(value: string, base?: string) {
  const url = new URL(value, base);
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash || !/^(?:p\d+-)?caldav\.icloud\.com$/.test(url.hostname)) throw new ICloudError("invalid");
  return url;
}
function collectionUrl(value: string, home: string) {
  const base = appleUrl(home), url = appleUrl(value, base.href);
  if (url.origin !== base.origin || !base.pathname.endsWith("/") || !url.pathname.startsWith(base.pathname) || /%2f|%5c/i.test(url.pathname)) throw new ICloudError("invalid");
  return url.href;
}
// Basic credentials never leave Apple's CalDAV hosts. Only read methods exist here.
export function appleTransport(email: string, password: string, transport: typeof fetch = fetch) {
  const deadline = Date.now() + 25_000; let calls = 0;
  const headers = { Authorization: `Basic ${Buffer.from(`${email}:${password}`).toString("base64")}` };
  const guarded: typeof fetch = async (input, options) => {
    let url = appleUrl(String(input));
    const method = (options?.method ?? "GET").toUpperCase();
    if (!["PROPFIND", "REPORT", "OPTIONS", "GET"].includes(method)) throw new ICloudError("invalid");
    for (let redirect = 0; redirect < 4; redirect++) {
      if (++calls > 12 || Date.now() >= deadline) throw new ICloudError("limit");
      let response: Response;
      const requestHeaders = new Headers(options?.headers); requestHeaders.set("Authorization", headers.Authorization);
      try { response = await transport(url, { ...options, headers: requestHeaders, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(Math.max(1, Math.min(10_000, deadline - Date.now()))) }); }
      catch { throw new ICloudError("unavailable"); }
      if ([301, 302, 307, 308].includes(response.status)) {
        const next = response.headers.get("location"); await response.body?.cancel();
        if (!next) throw new ICloudError("invalid");
        const target = appleUrl(next, url.href);
        if (url.pathname === "/.well-known/caldav" && options?.redirect === "manual") return new Response(null, { status: response.status, headers: { Location: target.href } });
        url = target; continue;
      }
      if ([401, 403].includes(response.status)) { await response.body?.cancel(); throw new ICloudError("credentials"); }
      if (!response.ok) { await response.body?.cancel(); throw new ICloudError("unavailable"); }
      if (!response.body || Number(response.headers.get("content-length")) > 2_000_000) { await response.body?.cancel(); throw new ICloudError("limit"); }
      const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
      try {
        while (true) { const r = await reader.read(); if (r.done) break; size += r.value.length; if (size > 2_000_000) throw new ICloudError("limit"); chunks.push(r.value); }
      } finally { await reader.cancel().catch(() => {}); }
      const text = Buffer.concat(chunks).toString("utf8");
      if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new ICloudError("invalid");
      // tsdav uses response.url to resolve discovery redirects and relative hrefs.
      const safe = new Response(text, { status: response.status, headers: { "Content-Type": response.headers.get("content-type") ?? "application/xml" } });
      Object.defineProperty(safe, "url", { value: url.href }); return safe;
    }
    throw new ICloudError("invalid");
  };
  return { fetch: guarded, headers };
}
const textValue = (value: unknown): string => {
  if (typeof value === "string") return value;
  const parsed = z.object({ _text: z.string().optional(), _cdata: z.string().optional() }).safeParse(value);
  return parsed.success ? parsed.data._text ?? parsed.data._cdata ?? "" : "";
};
export function createICloudProvider(transport: typeof fetch = fetch) {
  return {
    async connect(email: string, password: string) {
      const options = appleTransport(email, password, transport);
      const account = await createAccount({ account: { accountType: "caldav", serverUrl: "https://caldav.icloud.com" }, ...options });
      if (!account.homeUrl) throw new ICloudError("invalid");
      const credentials = { email, password, homeUrl: appleUrl(account.homeUrl).href };
      // A successful discovery alone is insufficient: verify readable collections.
      const calendars = await this.calendars(credentials); return { credentials, calendars };
    },
    async calendars(credentials: ICloudCredentials): Promise<CalendarSource[]> {
      const home = appleUrl(credentials.homeUrl).href;
      const rows = await propfind({ url: home, depth: "1", props: { "d:displayname": {}, "d:resourcetype": {}, "c:supported-calendar-component-set": {}, "ca:calendar-color": {} }, ...appleTransport(credentials.email, credentials.password, transport) });
      if (rows.length > 201) throw new ICloudError("limit");
      const result: CalendarSource[] = [];
      for (const row of rows) {
        if (!row.ok || row.parseError) throw new ICloudError("unavailable");
        const props = row.props ?? {};
        if (!props.resourcetype || typeof props.resourcetype !== "object") throw new ICloudError("invalid");
        if (!Object.hasOwn(props.resourcetype, "calendar")) continue;
        if (!row.href) throw new ICloudError("invalid");
        const components = props.supportedCalendarComponentSet?.comp;
        const types = (Array.isArray(components) ? components : components ? [components] : []).map(c => c?._attributes?.name);
        if (types.length && !types.includes("VEVENT")) continue;
        const color = textValue(props.calendarColor);
        result.push({ calendarId: collectionUrl(row.href, home), title: (textValue(props.displayname) || "Calendário iCloud").slice(0, 240), color: /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(color) ? color.slice(0, 7) : null, readable: true });
      }
      if (result.length > 200) throw new ICloudError("limit");
      return result;
    },
    async events(credentials: ICloudCredentials, calendarId: string, window: ReturnType<typeof calendarWindow>) {
      const url = collectionUrl(calendarId, credentials.homeUrl);
      const objects = await fetchCalendarObjects({ calendar: { url }, timeRange: { start: window.timeMin, end: window.timeMax }, expand: true, useMultiGet: false, urlFilter: () => true, ...appleTransport(credentials.email, credentials.password, transport) });
      if (objects.length > 1000) throw new ICloudError("limit");
      return parseExpandedEvents(objects.map(o => { if (typeof o.data !== "string") throw new ICloudError("invalid"); return o.data; }), window, calendarId);
    },
  };
}
export const icloudProvider = createICloudProvider();
export type ICloudProvider = ReturnType<typeof createICloudProvider>;
