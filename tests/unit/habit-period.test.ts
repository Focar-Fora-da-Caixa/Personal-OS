import assert from "node:assert/strict";
import { test } from "node:test";
import { habitPeriod, sumQuantities, quantityUnits, habitHistoryText } from "../../src/features/daily/habit-period";

const base = { frequency: "weekly" as const, effectiveFrom: "2026-01-01", effectiveUntil: null, weekStartsOn: 1 };
test("períodos semanais respeitam o início salvo, a vigência e a virada do ano", () => {
  assert.deepEqual(habitPeriod(base, "2027-01-01"), { startsOn: "2026-12-28", endsOn: "2027-01-03" });
  assert.deepEqual(habitPeriod({ ...base, weekStartsOn: 0 }, "2027-01-01"), { startsOn: "2026-12-27", endsOn: "2027-01-02" });
  assert.deepEqual(habitPeriod({ ...base, effectiveFrom: "2026-12-09", effectiveUntil: "2026-12-11" }, "2026-12-10"), { startsOn: "2026-12-09", endsOn: "2026-12-11" });
  assert.deepEqual(habitPeriod({ ...base, effectiveFrom: "1900-01-01", weekStartsOn: 0 }, "1900-01-01"), { startsOn: "1900-01-01", endsOn: "1900-01-06" });
});
test("períodos mensais respeitam fevereiro bissexto e os limites da regra", () => {
  assert.deepEqual(habitPeriod({ ...base, frequency: "monthly" }, "2028-02-20"), { startsOn: "2028-02-01", endsOn: "2028-02-29" });
  assert.deepEqual(habitPeriod({ ...base, frequency: "monthly", effectiveFrom: "2026-12-14" }, "2026-12-15"), { startsOn: "2026-12-14", endsOn: "2026-12-31" });
});
test("quantidades acumulam seis casas decimais sem erro de ponto flutuante", () => {
  assert.equal(sumQuantities(["0.1", "0.2"]), "0.3");
  assert.equal(sumQuantities(["999999999.999999", "0.000001"]), "1000000000");
  assert.equal(sumQuantities([]), "0");
  assert.equal(quantityUnits("0,300000"), quantityUnits("0.3"));
});
test("histórico diferencia contribuição por data de conclusão diária", () => {
  const row = { quantity: "1", target: "3", unit: "treinos", state: "partial" };
  assert.match(habitHistoryText({ ...row, frequency: "weekly" }), /Meta semanal/);
  assert.doesNotMatch(habitHistoryText({ ...row, frequency: "weekly" }), /Parcial/);
  assert.equal(habitHistoryText({ ...row, frequency: "daily" }), "1 / 3 treinos · Parcial");
});
