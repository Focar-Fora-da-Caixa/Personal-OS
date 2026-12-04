import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewInput } from "../../src/features/reviews/domain";

test("reflexões validam tamanho, período e versão sem aceitar estado ou métricas do cliente", () => {
  const base = { id: "", startsOn: "2026-11-23", endsOn: "2026-11-29", expectedVersion: 0, wins: "  Um avanço  ", challenges: "", lessons: "", nextSteps: "", operation: "save" };
  const value = reviewInput.parse({ ...base, state: "completed", metricsSnapshot: { plannedTasks: 99 }, userId: "outro" });
  assert.equal(value.wins, "Um avanço");
  assert.equal(Object.hasOwn(value, "state"), false);
  assert.equal(Object.hasOwn(value, "metricsSnapshot"), false);
  assert.equal(Object.hasOwn(value, "userId"), false);
  assert.equal(reviewInput.safeParse({ ...base, wins: "x".repeat(20001) }).success, false);
  assert.equal(reviewInput.safeParse({ ...base, startsOn: "2026-02-30" }).success, false);
  assert.equal(reviewInput.safeParse({ ...base, expectedVersion: -1 }).success, false);
});
