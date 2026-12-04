import assert from "node:assert/strict";
import { test } from "node:test";
import { credentialContext, digest, seal, sessionBinding, unseal } from "../../src/features/calendar/crypto";
import { calendarEvent, calendarWindow, safeEventLink } from "../../src/features/calendar/domain";
import { CalendarApiError, listCalendars, listEvents, type CalendarFetch } from "../../src/features/calendar/api";
import { hasCalendarScopes, CALENDAR_SCOPES } from "../../src/features/calendar/provider";

test("Calendar credentials: authenticated encryption binds owner, generation and purpose", () => {
  const secret = "a".repeat(48), context = credentialContext("owner", "connection", 1, "refresh");
  const ciphertext = seal(secret, context, "secret-token");
  assert.equal(unseal(secret, context, ciphertext), "secret-token");
  assert.notEqual(ciphertext, seal(secret, context, "secret-token"));
  assert.equal(ciphertext.includes("secret-token"), false);
  for (const badContext of [credentialContext("other", "connection", 1, "refresh"), credentialContext("owner", "connection", 2, "refresh"), credentialContext("owner", "connection", 1, "access")]) assert.throws(() => unseal(secret, badContext, ciphertext));
  assert.throws(() => unseal("b".repeat(48), context, ciphertext));
  const parts = ciphertext.split("."); parts[2] = Buffer.from("tampered").toString("base64url");
  assert.throws(() => unseal(secret, context, parts.join(".")));
  assert.notEqual(sessionBinding(secret, "owner", "one"), sessionBinding(secret, "owner", "two"));
  assert.notEqual(digest("CalendarA"), digest("calendara"));
  assert.equal(hasCalendarScopes(CALENDAR_SCOPES), true); assert.equal(hasCalendarScopes([CALENDAR_SCOPES[0]]), false);
});

test("Calendar window and events respect DST, exclusive all-day ends and midnight", () => {
  const spring = calendarWindow("2026-03-08", "America/New_York", 1);
  assert.equal((Date.parse(spring.timeMax) - Date.parse(spring.timeMin)) / 3600000, 167);
  const autumn = calendarWindow("2026-11-01", "America/New_York", 1);
  assert.equal((Date.parse(autumn.timeMax) - Date.parse(autumn.timeMin)) / 3600000, 169);
  const window = calendarWindow("2026-12-04", "America/Sao_Paulo", 1);
  assert.equal(window.timeMin, "2026-11-30T03:00:00.000Z");
  const allDay = calendarEvent({ id: "a", start: { date: "2026-12-01" }, end: { date: "2026-12-03" } }, window, "a");
  assert.deepEqual(allDay!.days, ["2026-12-01", "2026-12-02"]);
  const overnight = calendarEvent({ id: "b", start: { dateTime: "2026-12-02T02:30:00Z" }, end: { dateTime: "2026-12-02T04:00:00Z" } }, window, "a");
  assert.deepEqual(overnight!.days, ["2026-12-01", "2026-12-02"]); assert.equal(overnight!.time, "23:30");
  assert.deepEqual(calendarEvent({ id: "c", start: { dateTime: "2026-12-01T23:00:00-03:00" }, end: { dateTime: "2026-12-02T00:00:00-03:00" } }, window, "a")!.days, ["2026-12-01"]);
  assert.equal(calendarEvent({ id: "cancelled", status: "cancelled" }, window, "a"), null);
  assert.throws(() => calendarEvent({ id: "bad", start: { dateTime: "invalid" }, end: { dateTime: "invalid" } }, window, "a"));
  assert.equal(safeEventLink("javascript:alert(1)"), null); assert.equal(safeEventLink("https://evil.example/calendar/x"), null);
  assert.equal(safeEventLink("https://www.google.com/calendar/event?eid=test"), "https://www.google.com/calendar/event?eid=test");
});

test("Calendar API pagination uses fixed host, bounded pages and expanded read-only window", async () => {
  const calls: URL[] = []; const window = calendarWindow("2026-12-04", "America/Sao_Paulo", 1);
  const transport: CalendarFetch = async (input, options) => {
    const url = new URL(String(input)); calls.push(url);
    assert.equal(url.origin, "https://www.googleapis.com"); assert.equal(options?.cache, "no-store"); assert.equal(options?.redirect, "error");
    assert.equal(new Headers(options?.headers).get("Authorization"), "Bearer token");
    assert.equal(url.searchParams.get("singleEvents"), "true"); assert.equal(url.searchParams.get("timeMin"), window.timeMin);
    return Response.json(url.searchParams.has("pageToken") ? { items: [{ id: "b", start: { date: "2026-12-02" }, end: { date: "2026-12-03" } }] } : { nextPageToken: "next", items: [{ id: "a", status: "cancelled" }] });
  };
  assert.equal((await listEvents("token", "name@example.com", window, transport)).length, 1);
  assert.equal(calls.length, 2); assert.ok(calls[0].pathname.includes("name%40example.com"));
  await assert.rejects(listCalendars("token", async () => Response.json({ nextPageToken: "repeat" })), CalendarApiError);
  await assert.rejects(listCalendars("token", async () => new Response(null, { status: 403 })), (e: unknown) => e instanceof CalendarApiError && e.status === 403);
  let retries = 0;
  assert.equal((await listCalendars("token", async () => ++retries === 1 ? new Response(null, { status: 429 }) : Response.json({ items: [{ id: "free", accessRole: "freeBusyReader" }, { id: "read", summary: "Work", accessRole: "reader", backgroundColor: "red;url(evil)" }] })))[0].readable, false);
  assert.equal(retries, 2);
  let rateCalls = 0;
  await assert.rejects(listCalendars("token", async () => { rateCalls++; return Response.json({ error: { errors: [{ reason: "userRateLimitExceeded" }] } }, { status: 403 }); }), (e: unknown) => e instanceof CalendarApiError && e.status === 429);
  assert.equal(rateCalls, 2);
  await assert.rejects(listCalendars("token", async () => new Response("{}", { headers: { "Content-Length": "2000001" } })), CalendarApiError);
});

test("Google OAuth adapter validates PKCE, state, nonce, audience and signature with the real OIDC SDK", async () => {
  const { generateKeyPairSync, sign } = await import("node:crypto");
  const { createGoogleProvider, callbackUrl } = await import("../../src/features/calendar/provider");
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const config = { BETTER_AUTH_URL: "https://personal.example", BETTER_AUTH_SECRET: "s".repeat(48), GOOGLE_CLIENT_ID: "test-client", GOOGLE_CLIENT_SECRET: "test-secret", OWNER_EMAIL: "owner@example.com" };
  let nonce = "expected-nonce", audience = config.GOOGLE_CLIENT_ID, corrupt = false, exchanges = 0;
  const verifier = "v".repeat(64), state = "state";
  const encode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const provider = createGoogleProvider(async (input, options) => {
    const url = new URL(String(input));
    if (url.pathname.endsWith("openid-configuration")) return Response.json({ issuer: "https://accounts.google.com", authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth", token_endpoint: "https://oauth2.googleapis.com/token", jwks_uri: "https://www.googleapis.com/oauth2/v3/certs", response_types_supported: ["code"], subject_types_supported: ["public"], id_token_signing_alg_values_supported: ["RS256"] });
    if (url.pathname.endsWith("/certs")) return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "key", alg: "RS256", use: "sig" }] });
    assert.equal(url.href, "https://oauth2.googleapis.com/token"); exchanges++;
    const body = new URLSearchParams(String(options?.body));
    assert.equal(body.get("code_verifier"), verifier); assert.equal(body.get("redirect_uri"), callbackUrl(config));
    const now = Math.floor(Date.now() / 1000);
    const payload = `${encode({ alg: "RS256", kid: "key" })}.${encode({ iss: "https://accounts.google.com", aud: audience, sub: "subject", exp: now + 3600, iat: now, nonce, email: config.OWNER_EMAIL, email_verified: true })}`;
    const signature = sign("RSA-SHA256", Buffer.from(payload), privateKey).toString("base64url");
    return Response.json({ access_token: "access", refresh_token: "refresh", token_type: "Bearer", expires_in: 3600, scope: CALENDAR_SCOPES.join(" "), id_token: `${payload}.${corrupt ? signature.slice(0, -6) + "AAAAAA" : signature}` });
  });
  const authorization = new URL(await provider.authorize(config, state, "expected-nonce", verifier, config.OWNER_EMAIL));
  assert.equal(authorization.searchParams.get("code_challenge_method"), "S256"); assert.equal(authorization.searchParams.get("access_type"), "offline");
  assert.equal(authorization.searchParams.get("scope")?.includes("calendar.events.readonly"), true);
  const responseUrl = new URL(callbackUrl(config)); responseUrl.search = new URLSearchParams({ code: "code", state }).toString();
  assert.equal((await provider.exchange(config, responseUrl, state, "expected-nonce", verifier)).subject, "subject");
  const count = exchanges;
  await assert.rejects(provider.exchange(config, responseUrl, "wrong-state", "expected-nonce", verifier)); assert.equal(exchanges, count);
  nonce = "wrong-nonce"; await assert.rejects(provider.exchange(config, responseUrl, state, "expected-nonce", verifier)); nonce = "expected-nonce";
  audience = "wrong-client"; await assert.rejects(provider.exchange(config, responseUrl, state, "expected-nonce", verifier)); audience = config.GOOGLE_CLIENT_ID;
  corrupt = true; await assert.rejects(provider.exchange(config, responseUrl, state, "expected-nonce", verifier));
});
