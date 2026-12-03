import assert from "node:assert/strict";
import { test } from "node:test";
import { readDatabaseConfig } from "../../src/lib/db/config";
import { readConfig } from "../../src/lib/env";

const fields = { DB_HOST: "localhost", DB_NAME: "test", DB_USER: "test", DB_PASSWORD: "test@#:/?%$=+" };

test("campos separados preservam a senha literal e a porta padrão", () => {
  const { config } = readDatabaseConfig(fields);
  assert.ok(config && "password" in config);
  assert.equal(config.password, fields.DB_PASSWORD);
  assert.equal(config.port, 3306);
});

test("URL existente tem precedência e URL inválida não usa outro banco silenciosamente", () => {
  assert.deepEqual(readDatabaseConfig({ ...fields, DATABASE_URL: "mysql://test:test@localhost/old" }).config, { uri: "mysql://test:test@localhost/old" });
  assert.equal(readDatabaseConfig({ ...fields, DATABASE_URL: "invalid" }).config, null);
});

test("configuração incompleta não inclui a senha em mensagens de erro", () => {
  const result = readDatabaseConfig({ DB_PASSWORD: fields.DB_PASSWORD, DB_PORT: "70000" });
  assert.equal(result.config, null);
  assert.ok(result.missing.includes("DB_PORT"));
  assert.equal(JSON.stringify(result).includes(fields.DB_PASSWORD), false);
});

test("login aceita banco por campos e continua fechado sem credenciais Google", () => {
  const auth = { BETTER_AUTH_URL: "https://app.example.com", BETTER_AUTH_SECRET: "test-only-secret-01234567890123456789", OWNER_EMAIL: "owner@example.com" };
  assert.equal(readConfig({ ...fields, ...auth }).config, null);
  assert.ok(readConfig({ ...fields, ...auth, GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test" }).config);
});
