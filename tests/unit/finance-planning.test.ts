import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { budgetInput, budgetProgress, financialOccurrenceWindow, financeRuleInput } from "../../src/features/finance/planning-domain";
test("budget uses exact remaining amounts and does not invent a percentage for zero limit", () => {
  assert.deepEqual(budgetProgress("100000", "60000", "20000"), { remaining: "40000", projectedRemaining: "20000", percentage: 60, over: false });
  assert.deepEqual(budgetProgress("0", "100", "0"), { remaining: "-100", projectedRemaining: "-100", percentage: 100, over: true });
  assert.equal(budgetProgress("0", "0", "0").percentage, 0);
  const base = { id: randomUUID(), expectedVersion: 0, month: "2026-12", categoryId: randomUUID(), amountMinor: "0,00" };
  assert.equal(budgetInput.parse(base).amountMinor, "0"); assert.equal(budgetInput.safeParse({ ...base, amountMinor: "-1" }).success, false);
});
test("financial recurrence preserves its cursor, skips nonexistent month days and never backfills past windows", () => {
  const rule = { startsOn: "2026-01-31", endsOn: null, frequency: "monthly" as const, interval: 1, weekdays: [], monthDay: 31, weekStartsOn: 1, nextGenerationOn: "2026-02-01" };
  assert.deepEqual(financialOccurrenceWindow(rule, "2026-02-01").dates, []);
  assert.deepEqual(financialOccurrenceWindow({ ...rule, nextGenerationOn: "2026-03-01" }, "2026-03-05").dates, ["2026-03-31"]);
  const daily = { ...rule, frequency: "daily" as const, startsOn: "2026-01-01", nextGenerationOn: "2026-01-01" };
  const resumed = financialOccurrenceWindow(daily, "2026-12-04"); assert.equal(resumed.dates[0], "2026-12-04"); assert.equal(resumed.dates.length, 30);
  assert.equal(financialOccurrenceWindow({ ...daily, nextGenerationOn: "2027-01-03" }, "2026-12-04").dates.length, 0);
  const input = { id: randomUUID(), expectedVersion: 0, accountId: randomUUID(), categoryId: randomUUID(), description: "Previsto", notes: "", amountMinor: "100,00", kind: "expense", frequency: "weekdays", interval: 1, weekdays: [], monthDay: 4, startsOn: "2026-12-04", endsOn: "" };
  assert.equal(financeRuleInput.safeParse(input).success, false); assert.equal(financeRuleInput.safeParse({ ...input, weekdays: [5] }).success, true);
});
