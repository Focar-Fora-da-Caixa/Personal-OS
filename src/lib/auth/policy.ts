import { z } from "zod";

export function isVerifiedEmail(email: string, emailVerified: boolean) {
  return emailVerified === true && z.email().safeParse(email.trim()).success;
}
export function isGoogleAccount(provider: string, subject: string) {
  return provider === "google" && subject.trim().length > 0;
}
export const LOGIN_SCOPES = ["openid", "email", "profile"] as const;
export function isBasicLoginScope(scope: string) { return (LOGIN_SCOPES as readonly string[]).includes(scope); }
