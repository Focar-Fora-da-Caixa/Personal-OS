import assert from "node:assert/strict";
import { test } from "node:test";
import { civilDate, habitInput, isHabitDay, planInput, quantityInput, shiftDate, todayIn } from "../../src/features/daily/domain";

test("datas civis respeitam timezone, virada do ano e ano bissexto", () => {
  assert.equal(todayIn("America/Sao_Paulo", new Date("2026-12-04T01:30:00Z")), "2026-12-03");
  assert.equal(todayIn("Asia/Tokyo", new Date("2026-12-04T01:30:00Z")), "2026-12-04");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDate("2028-02-28", 1), "2028-02-29");
  assert.equal(civilDate.safeParse("2026-02-29").success, false);
  assert.equal(civilDate.safeParse("2026-13-01").success, false);
});
test("hábito só fica previsto na vigência e nos dias selecionados", () => {
  const schedule = { effectiveFrom: "2026-12-01", effectiveUntil: "2026-12-31", frequency: "weekdays" as const, weekdays: [1, 3, 5] };
  assert.equal(isHabitDay(schedule, "2026-12-02"), true);
  assert.equal(isHabitDay(schedule, "2026-12-03"), false);
  assert.equal(isHabitDay(schedule, "2027-01-01"), false);
  assert.equal(isHabitDay({ ...schedule, frequency: "daily" }, "2026-11-30"), false);
});
test("quantidades aceitam decimal brasileiro e rejeitam negativo, notação e excesso", () => {
  assert.equal(quantityInput.parse("2,5"), "2.5");
  for (const invalid of ["-1", "1e4", "1.000.000", "0.1234567", "Infinity", "1000000000"]) assert.equal(quantityInput.safeParse(invalid).success, false);
  const base = { name: "Água", areaId: "ba83db23-914b-47aa-af8f-0bdf0f5e762d", frequency: "weekdays", weekdays: [], target: "1", unit: "copo" };
  assert.equal(habitInput.safeParse(base).success, false);
  assert.equal(habitInput.safeParse({ ...base, weekdays: [1], target: "0" }).success, false);
});
test("planejamento impede tarefa repetida e versão negativa", () => {
  const input = { date: "2026-12-03", expectedVersion: "0", notes: "", main: "ba83db23-914b-47aa-af8f-0bdf0f5e762d", secondary1: "", secondary2: "", secondary3: "" };
  assert.equal(planInput.safeParse(input).success, true);
  assert.equal(planInput.safeParse({ ...input, secondary1: input.main }).success, false);
  assert.equal(planInput.safeParse({ ...input, expectedVersion: -1 }).success, false);
});
