import test from "node:test";
import assert from "node:assert/strict";
import { searchInput, searchItemHref } from "../../src/features/search/domain";

test("global search bounds terms, kinds, archive filters and pagination without changing literal terms", () => {
  assert.deepEqual(searchInput.parse({ q: "  %_' OR 1=1  " }), { q: "%_' OR 1=1", kind: "all", state: "active", page: 1 });
  for (const raw of [{ q: "" }, { q: "a" }, { q: "x".repeat(161) }, { q: "test", kind: "auth" }, { q: "test", state: "deleted" }, { q: "test", page: 2 }, { q: "test", kind: "task", page: 1001 }, { q: ["test"] }]) assert.equal(searchInput.safeParse(raw).success, false);
  assert.equal(searchInput.safeParse({ q: "Violão", kind: "task", page: 2 }).success, true);
  assert.equal(searchItemHref("area", "123", true), "/areas?filter=archived#area-123");
  assert.equal(searchItemHref("material", "child", false, "parent"), "/skills/parent#material-child");
  assert.equal(searchItemHref("task", "123", true), "/tasks/123");
});
