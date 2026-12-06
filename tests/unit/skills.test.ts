import test from "node:test";
import assert from "node:assert/strict";
import { resourceHref, sessionInput, skillFilters, studyTime } from "../../src/features/skills/domain";

test("study links accept HTTPS without embedded credentials; session dates and duration are bounded", () => {
  for (const url of ["javascript:alert(1)", "http://example.com", "https://user:pass@example.com", "/local", "data:text/html,hi"]) assert.equal(resourceHref(url), null);
  assert.equal(resourceHref("https://docs.google.com/document/d/123"), "https://docs.google.com/document/d/123");
  const session = { id: "d52ea347-7db5-4a88-93b5-d8b980b74112", skillId: "d52ea347-7db5-4a88-93b5-d8b980b74113", expectedVersion: 0, date: "2026-12-06", durationMinutes: 45, notes: "", learning: "" };
  assert.equal(sessionInput.safeParse(session).success, true);
  for (const durationMinutes of [0, -1, 1.5, 1441]) assert.equal(sessionInput.safeParse({ ...session, durationMinutes }).success, false);
  assert.equal(sessionInput.safeParse({ ...session, date: "2026-02-30" }).success, false);
  assert.equal(skillFilters.safeParse({ page: -1 }).success, false);
  assert.equal(studyTime(0), "0min"); assert.equal(studyTime(60), "1h"); assert.equal(studyTime(90), "1h 30min");
});
