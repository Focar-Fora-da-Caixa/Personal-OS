import test from "node:test";
import assert from "node:assert/strict";
import { validSyncAuthorization } from "../../src/features/sync/auth";

test("scheduler requires a distinct configured bearer secret", () => {
  const secret = "a".repeat(48);
  assert.equal(validSyncAuthorization(`Bearer ${secret}`, secret), true);
  for (const value of [null, "Bearer wrong", `Basic ${secret}`, `Bearer ${secret}x`]) {
    assert.equal(validSyncAuthorization(value, secret), false);
  }
  assert.equal(validSyncAuthorization("Bearer short", "short"), false);
  assert.equal(validSyncAuthorization(`Bearer ${secret}`, undefined), false);
});
