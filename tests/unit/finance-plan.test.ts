import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { exportPlanCsv, parsePlanCsv, planMonths, totals, valueInput, type ImportRow } from "../../src/features/finance/plan/domain";
const row = (patch: Partial<ImportRow> = {}): ImportRow => ({ key: "item-1", name: "Assinatura de teste", groupName: "Serviços", kind: "expense", month: "2026-12", amountMinor: "1005", dueOn: "2026-12-05", paid: false, expectedVersion: 0, ...patch });
test("plan CSV: exact cents, quoted fields, formula injection protection and reversible exports", () => {
  const rows = [row({ name: '=HYPERLINK("bad")', groupName: "Grupo;teste" }), row({ key: "other", name: "'=texto", groupName: "Uma\nlinha", amountMinor: "0", dueOn: null })];
  assert.deepEqual(parsePlanCsv(exportPlanCsv(rows)), rows);
  const googleCsv = exportPlanCsv([row()]).replaceAll('";"', '","').replace("chave;grupo;descricao;tipo;mes;valor;vencimento;pago;versao", "chave,grupo,descricao,tipo,mes,valor,vencimento,pago,versao");
  assert.deepEqual(parsePlanCsv(googleCsv), [row()]);
  assert.ok(exportPlanCsv(rows).includes("'=HYPERLINK"));
  assert.deepEqual(totals([row(), row({ amountMinor: "5", kind: "income" }), row({ amountMinor: null })]), { income: "5", expense: "1005", remaining: "-1000" });
  assert.deepEqual(planMonths("2026-11", 3), ["2026-11", "2026-12", "2027-01"]);
  assert.deepEqual(planMonths("2199-12"), ["2199-12"]);
});
test("plan CSV: duplicates, malformed dates, metadata changes and ambiguous amounts block the whole input", () => {
  assert.throws(() => parsePlanCsv(exportPlanCsv([row(), row()])));
  assert.throws(() => parsePlanCsv(exportPlanCsv([row(), row({ month: "2027-01", name: "Outro nome", dueOn: null })])));
  assert.throws(() => parsePlanCsv(exportPlanCsv([row({ dueOn: "2027-01-05" })])));
  assert.throws(() => parsePlanCsv(exportPlanCsv([row()]).replace('"10,05"', '"1.005.4"')));
  assert.throws(() => parsePlanCsv('chave;"grupo'));
  assert.throws(() => parsePlanCsv("a".repeat(1500001)));
  assert.equal(valueInput.safeParse({ lineId: randomUUID(), month: "2026-12", expectedVersion: 0, amountMinor: "", dueOn: "", paid: "nao" }).success, true);
  assert.equal(valueInput.safeParse({ lineId: randomUUID(), month: "2026-12", expectedVersion: 0, amountMinor: "", dueOn: "", paid: "sim" }).success, false);
});
