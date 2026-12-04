import assert from "node:assert/strict";
import { test } from "node:test";
import { isPaused, occurrenceDates, occursOn, recurrenceInput, scheduleInput } from "../../src/features/routines/domain";

const base = { startsOn: "2026-01-01", endsOn: null, frequency: "daily" as const, interval: 1, weekdays: [], monthDay: 31, weekStartsOn: 1 };
test("recorrência mensal pula dia inexistente e respeita intervalo e fim", () => {
  const monthly = { ...base, frequency: "monthly" as const };
  assert.equal(occursOn(monthly, "2026-01-31"), true);
  assert.equal(occursOn(monthly, "2026-02-28"), false);
  assert.equal(occursOn({ ...monthly, monthDay: 29 }, "2028-02-29"), true);
  assert.equal(occursOn({ ...monthly, interval: 2 }, "2026-02-28"), false);
  assert.equal(occursOn({ ...monthly, endsOn: "2026-01-30" }, "2026-01-31"), false);
});
test("diária e dias da semana usam datas civis e janela limitada", () => {
  assert.deepEqual(occurrenceDates({ ...base, interval: 2 }, "2026-01-01", "2026-01-06"), ["2026-01-01", "2026-01-03", "2026-01-05"]);
  assert.equal(occurrenceDates(base, "2026-01-01", "2026-12-31").length, 30);
  const weekly = { ...base, frequency: "weekdays" as const, weekdays: [1, 3], interval: 2, startsOn: "2026-12-02" };
  assert.equal(occursOn(weekly, "2026-11-30"), false);
  assert.equal(occursOn(weekly, "2026-12-02"), true);
  assert.equal(occursOn(weekly, "2026-12-07"), false);
  assert.equal(occursOn(weekly, "2026-12-14"), true);
});
test("pausas incluem os limites sem marcar dias vizinhos", () => {
  const pauses = [{ startsOn: "2026-12-03", endsOn: "2026-12-05" }];
  assert.equal(isPaused(pauses, "2026-12-03"), true);
  assert.equal(isPaused(pauses, "2026-12-05"), true);
  assert.equal(isPaused(pauses, "2026-12-06"), false);
  assert.equal(isPaused([{ ...pauses[0], endsOn: null }], "2027-01-01"), true);
});
test("entradas rejeitam intervalos vazios, série semanal sem dias e alvo zero", () => {
  const input = { ...base, title: "Rotina", description: "", areaId: "", projectId: "", endsOn: "", frequency: "weekdays", weekdays: [] };
  assert.equal(recurrenceInput.safeParse(input).success, false);
  assert.equal(recurrenceInput.safeParse({ ...input, weekdays: [1], interval: 0 }).success, false);
  assert.equal(recurrenceInput.safeParse({ ...input, weekdays: [1], endsOn: "2025-12-31" }).success, false);
  assert.equal(scheduleInput.safeParse({ id: "ba83db23-914b-47aa-af8f-0bdf0f5e762d", expectedVersion: 1, effectiveFrom: "2026-12-04", frequency: "daily", weekdays: [], target: "0", unit: "vez" }).success, false);
});

test("edição e prévia preservam a âncora e ignoram a janela já gerada", async () => {
  const { recurrenceEditInput, recurrencePreview } = await import("../../src/features/routines/domain");
  const input = { id: "ba83db23-914b-47aa-af8f-0bdf0f5e762d", expectedVersion: 2, title: "Modelo", description: "", areaId: "", projectId: "", frequency: "daily", interval: 1, weekdays: [], monthDay: 1, endsOn: "", startsOn: "2026-12-20", active: true, nextGenerationOn: "2026-12-01" };
  const parsed = recurrenceEditInput.parse(input);
  assert.equal(Object.hasOwn(parsed, "startsOn"), false);
  assert.equal(Object.hasOwn(parsed, "active"), false);
  assert.equal(Object.hasOwn(parsed, "nextGenerationOn"), false);
  assert.equal(recurrenceEditInput.safeParse({ ...input, frequency: "weekdays" }).success, false);
  const rule = { startsOn: "2026-12-01", endsOn: null, nextGenerationOn: "2026-12-31", frequency: "daily" as const, interval: 1, weekdays: [], monthDay: 1, weekStartsOn: 1 };
  assert.deepEqual(recurrencePreview(rule, "2026-12-04").dates, ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
  assert.deepEqual(recurrencePreview({ ...rule, endsOn: "2026-12-15" }, "2026-12-04").dates, []);
  assert.deepEqual(recurrencePreview({ ...rule, startsOn: "2199-12-01", nextGenerationOn: "2199-12-31" }, "2199-12-30").dates, ["2199-12-31"]);
});
