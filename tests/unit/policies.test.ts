import assert from "node:assert/strict";
import { test } from "node:test";
import { isGoogleAccount, isVerifiedEmail, isBasicLoginScope } from "../../src/lib/auth/policy";
import { readConfig } from "../../src/lib/env";
import { preferencesInput } from "../../src/features/settings/schemas";

test("beta aceita diferentes contas Google verificadas e mantém provedores e escopos restritos", () => {
  assert.equal(isVerifiedEmail("first@example.com", true), true);
  assert.equal(isVerifiedEmail("second@example.com", true), true);
  assert.equal(isVerifiedEmail("first@example.com", false), false);
  assert.equal(isVerifiedEmail("invalid", true), false);
  assert.equal(isGoogleAccount("google", "first-subject"), true);
  assert.equal(isGoogleAccount("google", "second-subject"), true);
  assert.equal(isGoogleAccount("google", "  "), false);
  assert.equal(isGoogleAccount("github", "subject"), false);
  assert.equal(isBasicLoginScope("openid"), true);
  assert.equal(isBasicLoginScope("https://www.googleapis.com/auth/calendar.events.readonly"), false);
});

test("ambiente incompleto falha fechado e não devolve valores secretos", () => {
  const result = readConfig({ BETTER_AUTH_SECRET: "short-secret" });
  assert.equal(result.config, null);
  assert.ok(result.missing.includes("BETTER_AUTH_SECRET"));
  assert.equal(JSON.stringify(result).includes("short-secret"), false);
});

test("origem de produção exige HTTPS e não pode conter credenciais ou path", () => {
  const base = { DATABASE_URL: "mysql://test:test@localhost/test", BETTER_AUTH_SECRET: "test-only-long-secret-01234567890123456789", GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test", OWNER_EMAIL: "owner@example.com" };
  assert.equal(readConfig({ ...base, BETTER_AUTH_URL: "http://personal.example.com" }).config, null);
  assert.equal(readConfig({ ...base, BETTER_AUTH_URL: "https://personal.example.com/path" }).config, null);
  assert.ok(readConfig({ ...base, BETTER_AUTH_URL: "https://personal.example.com" }).config);
  assert.ok(readConfig({ ...base, BETTER_AUTH_URL: "http://localhost:3000" }).config);
});

test("preferências rejeitam timezone inválido e versão ausente", () => {
  assert.equal(preferencesInput.safeParse({ theme: "dark", timezone: "Unknown/Zone", weekStartsOn: 1, expectedVersion: 1 }).success, false);
  assert.equal(preferencesInput.safeParse({ theme: "dark", timezone: "America/Sao_Paulo", weekStartsOn: 1 }).success, false);
  assert.equal(preferencesInput.safeParse({ theme: "dark", timezone: "America/Sao_Paulo", weekStartsOn: 1, expectedVersion: 1 }).success, true);
});


test("beta não depende do email nem do subject fixos do antigo piloto", () => {
  const base = { DATABASE_URL: "mysql://test:test@localhost/test", BETTER_AUTH_URL: "https://personal.example.com", BETTER_AUTH_SECRET: "test-only-long-secret-01234567890123456789", GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test" };
  assert.ok(readConfig(base).config);
  assert.ok(readConfig({ ...base, OWNER_EMAIL: "legacy@example.com", OWNER_GOOGLE_SUB: "legacy-subject" }).config);
});
