import assert from "node:assert/strict";
import { test } from "node:test";
import { goalInput, projectInput, startOfWeek, weekInput } from "../../src/features/planning/domain";
test("semana respeita preferência e atravessa virada do ano", () => {
  assert.equal(startOfWeek("2027-01-01", 1), "2026-12-28");
  assert.equal(startOfWeek("2027-01-01", 0), "2026-12-27");
});
test("metas exigem horizonte e progresso válido; projetos rejeitam prazo anterior ao início", () => {
  const base = { id: "", expectedVersion: 0, title: "Resultado", description: "", areaId: "ba83db23-914b-47aa-af8f-0bdf0f5e762d", archive: "no", dueDate: "" };
  assert.equal(goalInput.safeParse({ ...base, horizonMonths: 60, status: "active", manualProgress: 100 }).success, true);
  assert.equal(goalInput.safeParse({ ...base, horizonMonths: 0, status: "active", manualProgress: 101 }).success, false);
  assert.equal(projectInput.safeParse({ ...base, startDate: "2026-12-04", dueDate: "2026-12-03", status: "planned", goalIds: [] }).success, false);
});
test("semana impede repetição de prioridades", () => {
  const id = "ba83db23-914b-47aa-af8f-0bdf0f5e762d";
  assert.equal(weekInput.safeParse({ startsOn: "2026-12-01", expectedVersion: 0, notes: "", first: id, second: id, third: "" }).success, false);
});
