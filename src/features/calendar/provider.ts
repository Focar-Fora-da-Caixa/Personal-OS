import * as oidc from "openid-client";
import type { AppConfig } from "@/lib/env";

export const CALENDAR_SCOPES = ["https://www.googleapis.com/auth/calendar.calendarlist.readonly", "https://www.googleapis.com/auth/calendar.events.readonly"];
export const CALENDAR_WRITE_SCOPE = "https://www.googleapis.com/auth/calendar.events";
export const hasCalendarWriteScope = (scopes: string[]) => scopes.includes(CALENDAR_WRITE_SCOPE) || scopes.includes("https://www.googleapis.com/auth/calendar");
export const hasCalendarScopes = (scopes: string[]) => (scopes.includes(CALENDAR_SCOPES[0]) || scopes.includes("https://www.googleapis.com/auth/calendar.readonly") || scopes.includes("https://www.googleapis.com/auth/calendar")) && (scopes.includes(CALENDAR_SCOPES[1]) || hasCalendarWriteScope(scopes));
export const callbackUrl = (config: AppConfig) => new URL("/api/integrations/google/calendar/callback", config.BETTER_AUTH_URL).href;
export type Grant = { accessToken: string; refreshToken?: string; expiresIn: number; refreshExpiresIn?: number; scopes?: string[]; subject?: string; email?: string; emailVerified?: boolean };
function grant(tokens: oidc.TokenEndpointResponse & oidc.TokenEndpointResponseHelpers): Grant {
  const claims = tokens.claims();
  return { accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresIn: tokens.expires_in ?? 0,
    refreshExpiresIn: typeof tokens.refresh_token_expires_in === "number" ? tokens.refresh_token_expires_in : undefined,
    scopes: typeof tokens.scope === "string" ? tokens.scope.split(/\s+/).filter(Boolean) : undefined,
    subject: claims?.sub, email: typeof claims?.email === "string" ? claims.email : undefined, emailVerified: claims?.email_verified === true };
}
export function createGoogleProvider(transport: typeof fetch = fetch, options: { callback?: (config: AppConfig) => string; scopes?: string[]; incremental?: boolean } = {}) {
  let cached: { key: string; promise: Promise<oidc.Configuration> } | undefined;
  async function configuration(config: AppConfig) {
    const key = config.GOOGLE_CLIENT_ID + config.GOOGLE_CLIENT_SECRET;
    if (!cached || cached.key !== key) {
      const promise = oidc.discovery(new URL("https://accounts.google.com"), config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET, undefined, {
        timeout: 10, execute: [oidc.enableNonRepudiationChecks],
        [oidc.customFetch]: async (url, options) => {
          const target = new URL(String(url));
          if (target.protocol !== "https:" || !["accounts.google.com", "oauth2.googleapis.com", "www.googleapis.com"].includes(target.hostname)) throw new Error("Invalid OAuth endpoint");
          const body = options.body instanceof Uint8Array ? new Uint8Array(options.body).buffer : options.body;
          return transport(url, { ...options, body, redirect: "error", cache: "no-store" });
        },
      });
      cached = { key, promise }; promise.catch(() => { if (cached?.promise === promise) cached = undefined; });
    }
    return cached.promise;
  }
  return {

    async authorize(config: AppConfig, state: string, nonce: string, verifier: string, email: string) {
      return oidc.buildAuthorizationUrl(await configuration(config), { redirect_uri: (options.callback ?? callbackUrl)(config), scope: ["openid", "email", ...(options.scopes ?? CALENDAR_SCOPES)].join(" "),
        state, nonce, code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: "S256",
        access_type: "offline", include_granted_scopes: options.incremental === false ? "false" : "true", prompt: "consent select_account", login_hint: email }).href;
    },
    async exchange(config: AppConfig, url: URL, state: string, nonce: string, verifier: string) {
      return grant(await oidc.authorizationCodeGrant(await configuration(config), url, { expectedState: state, expectedNonce: nonce, pkceCodeVerifier: verifier, idTokenExpected: true }));
    },
    async refresh(config: AppConfig, refreshToken: string) { return grant(await oidc.refreshTokenGrant(await configuration(config), refreshToken)); },
  };
}
export const googleProvider = createGoogleProvider();
export const googleCalendarWriteProvider = createGoogleProvider(fetch, { scopes: [CALENDAR_SCOPES[0], CALENDAR_WRITE_SCOPE] });
export function invalidGrant(error: unknown) { return error instanceof Error && "code" in error && error.code === "OAUTH_RESPONSE_BODY_ERROR" && "error" in error && error.error === "invalid_grant"; }
export type Provider = typeof googleProvider;
