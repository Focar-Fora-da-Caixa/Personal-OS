import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { journalInput, journalFilters, journalKinds, journalTitle } from "../../src/features/journal/domain";
const base = { id: "", expectedVersion: 0, date: "2026-12-06", title: "", body: "Um pensamento", kind: "journal", areaId: "", goalIds: [], projectIds: [], reviewIds: [] };
test("journal accepts multiple kinds and plain text while bounding fields and identifiers", () => {
  for (const kind of journalKinds) assert.equal(journalInput.parse({ ...base, kind }).kind, kind);
  assert.equal(journalInput.parse({ ...base, body: "  linha 1\nlinha 2  " }).body, "  linha 1\nlinha 2  ");
  assert.equal(journalTitle({ title: "", date: base.date, kind: "learning" }), "Aprendizado · 06/12/2026");
  for (const patch of [{ body: "  " }, { body: "x".repeat(100001) }, { title: "x".repeat(241) }, { date: "2026-02-30" }, { goalIds: ["other"] }, { expectedVersion: -1 }]) assert.equal(journalInput.safeParse({ ...base, ...patch }).success, false);
  const id = randomUUID(); assert.equal(journalInput.safeParse({ ...base, projectIds: [id, id] }).success, false);
});
test("journal filters preserve literal search terms and reject invalid ranges and unbounded pages", () => {
  assert.equal(journalFilters.parse({ q: "%_texto" }).q, "%_texto");
  for (const filters of [{ from: "2026-12-06", to: "2026-12-05" }, { page: 0 }, { page: 10001 }, { goal: "foreign" }]) assert.equal(journalFilters.safeParse(filters).success, false);
});
