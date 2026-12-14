import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { flowAssignments, freshFlow, withoutFlowReference, flowBlocksInput, type FlowBlock } from "../../src/features/day-flow/domain";
const block = (patch: Partial<FlowBlock> = {}): FlowBlock => ({ id: randomUUID(), title: "Foco", time: null, scope: "none", scopeId: null, taskIds: [], habitIds: [], action: "none", state: "todo", ...patch });
test("day flow reserves explicit tasks before broader scopes, deduplicates habits and keeps unassigned items", () => {
  const project = randomUUID(), h = randomUUID();
  const tasks = [{ id: "one", status: "todo", projectId: project, areaId: null }, { id: "two", status: "done", projectId: project, areaId: null }, { id: "three", status: "todo", projectId: null, areaId: null }, { id: "canceled", status: "canceled", projectId: project, areaId: null }];
  const result = flowAssignments([block({ scope: "project", scopeId: project, habitIds: [h] }), block({ taskIds: ["one"], habitIds: [h] })], tasks, [{ habit: { id: h } }]);
  assert.deepEqual(result.groups.map(group => group.tasks.map(task => task.id)), [["two"], ["one"]]);
  assert.deepEqual(result.groups.map(group => group.habits.length), [1, 0]);
  assert.deepEqual(result.remainingTasks.map(task => task.id), ["three"]);
});
test("new days reset states without copying concrete tasks; removing references preserves moment titles", () => {
  const id = randomUUID(), original = [block({ scope: "project", scopeId: id, taskIds: [id], habitIds: [id], state: "done" })];
  const copy = freshFlow(original); copy[0].habitIds.push(randomUUID());
  assert.equal(original[0].habitIds.length, 1); assert.equal(copy[0].state, "todo"); assert.deepEqual(copy[0].taskIds, []);
  const removed = withoutFlowReference(original, "project", id);
  assert.equal(removed[0].title, "Foco"); assert.equal(removed[0].scope, "none"); assert.equal(removed[0].scopeId, null);
  assert.deepEqual(withoutFlowReference(original, "task", id)[0].taskIds, []);
  assert.deepEqual(withoutFlowReference(original, "habit", id)[0].habitIds, []);
});
test("flow validation rejects invalid times, missing scopes and duplicate moment ids", () => {
  const first = block();
  assert.equal(flowBlocksInput.safeParse([{ ...first, time: "25:10" }]).success, false);
  assert.equal(flowBlocksInput.safeParse([{ ...first, scope: "area" }]).success, false);
  assert.equal(flowBlocksInput.safeParse([first, first]).success, false);
});
