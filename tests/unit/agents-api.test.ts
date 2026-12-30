import test from "node:test";
import assert from "node:assert/strict";
import { createTaskInput, patchTaskInput, resolveAgentTiming, taskQuery, idempotencyKey } from "../../src/features/agents-api/domain";
test("agent API: strict inputs, civil dates, explicit versions and bounded keys", () => {
  assert.equal(createTaskInput.safeParse({ title: "Task", user_id: "other" }).success, false);
  assert.equal(patchTaskInput.safeParse({ title: "Updated" }).success, false);
  assert.equal(patchTaskInput.safeParse({ expected_version: 1 }).success, false);
  assert.equal(createTaskInput.safeParse({ title: "Task", due_at: "2026-12-30T09:00:00" }).success, false);
  assert.equal(taskQuery.safeParse({ limit: 51 }).success, false);
  assert.equal(taskQuery.safeParse({ due_before: "2026-02-30" }).success, false);
  assert.throws(() => idempotencyKey(null)); assert.throws(() => idempotencyKey("secret\nkey"));
  assert.equal(idempotencyKey("request-123"), "request-123");
});
test("agent API: scheduling preserves local fields, offset conversion, DST and estimates", () => {
  assert.deepEqual(resolveAgentTiming({ scheduled_date: "2026-12-30" }, "America/Sao_Paulo"), { scheduledDate: "2026-12-30", scheduledTime: null, durationMinutes: null });
  assert.deepEqual(resolveAgentTiming({ due_at: "2026-12-31T01:00:00Z", duration_minutes: 30 }, "America/Sao_Paulo"), { scheduledDate: "2026-12-30", scheduledTime: "22:00", durationMinutes: 30 });
  assert.throws(() => resolveAgentTiming({ due_at: "2026-12-31T01:00:15Z", duration_minutes: 30 }, "America/Sao_Paulo"));
  assert.throws(() => resolveAgentTiming({ due_at: "2026-12-31T01:00:00Z" }, "America/Sao_Paulo"));
  assert.throws(() => resolveAgentTiming({ scheduled_date: "2026-03-08", scheduled_time: "02:30", duration_minutes: 30 }, "America/New_York"));
  const current = { scheduledDate: "2026-12-30", scheduledTime: "09:00", durationMinutes: 30 };
  assert.deepEqual(resolveAgentTiming({}, "America/Sao_Paulo", current), current);
  assert.deepEqual(resolveAgentTiming({ scheduled_date: null }, "America/Sao_Paulo", current), { scheduledDate: null, scheduledTime: null, durationMinutes: 30 });
});

test("agent OpenAPI: unique operations, resolvable schemas and an explicit write contract", async () => {
  const { agentOpenApi } = await import("../../src/features/agents-api/openapi");
  const operations = Object.values(agentOpenApi.paths).flatMap(path => Object.values(path));
  assert.equal(new Set(operations.map(operation => operation.operationId)).size, operations.length);
  function visit(value: unknown) {
    if (!value || typeof value !== "object") return;
    for (const [key, item] of Object.entries(value)) {
      if (key === "$ref") { assert.equal(typeof item, "string"); const name = String(item).split("/").at(-1)!; assert.ok(name in agentOpenApi.components.schemas); }
      else visit(item);
    }
  }
  visit(agentOpenApi);
  assert.ok(!("delete" in agentOpenApi.paths["/tasks/{id}"]));
  assert.ok(agentOpenApi.paths["/tasks/{id}"].patch.requestBody.required);
});
