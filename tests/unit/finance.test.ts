import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMoney, moneyText, moneyField, savingsMetrics, monthRange, entryInput, transferInput } from "../../src/features/finance/domain";
import { randomUUID } from "node:crypto";
test("financial values use exact integer cents and clear Brazilian input", () => {
  assert.equal(parseMoney("1.250,50"), "125050"); assert.equal(parseMoney("0,1"), "10"); assert.equal(parseMoney("-120,90", true), "-12090");
  assert.equal(moneyText("-12090"), "-R$ 120,90"); assert.equal(moneyField("125050"), "1250,50");
  assert.equal((BigInt(parseMoney("0,10")) + BigInt(parseMoney("0,20"))).toString(), "30");
  for (const invalid of ["1e3", "12,345", "12.34", "1.23.456,78", "NaN", "Infinity", "-5", "1000000000000,00"]) assert.throws(() => parseMoney(invalid));
  assert.deepEqual(savingsMetrics("100000", "60000"), { net: "40000", reference: "20000", rate: "40,00%" });
  assert.equal(savingsMetrics("0", "60000").rate, null); assert.equal(savingsMetrics("10000", "15000").rate, "-50,00%");
  assert.equal(savingsMetrics("3", "0").reference, "1");
});
test("financial dates, settlement and transfer shapes are validated", () => {
  assert.deepEqual(monthRange("2024-02"), { start: "2024-02-01", endExclusive: "2024-03-01" });
  const base = { id: randomUUID(), expectedVersion: 0, accountId: randomUUID(), categoryId: randomUUID(), description: "Teste", amountMinor: "10,00", kind: "expense", status: "settled", occurredOn: "2026-12-04", settledOn: "", notes: "" };
  assert.equal(entryInput.safeParse(base).success, false); assert.equal(entryInput.safeParse({ ...base, settledOn: "2026-12-04" }).success, true);
  assert.equal(entryInput.safeParse({ ...base, status: "planned", settledOn: "2026-12-04" }).success, false);
  assert.equal(entryInput.safeParse({ ...base, status: "planned", amountMinor: "0" }).success, false);
  const account = randomUUID(); assert.equal(transferInput.safeParse({ id: randomUUID(), fromAccountId: account, toAccountId: account, amountMinor: "10,00", occurredOn: "2026-12-04", description: "Mesmo destino" }).success, false);
});
