import { z } from "zod";
import { civilDate } from "@/features/daily/domain";
import { MAX_MONEY_MINOR, monthInput, moneyField, parseMoney } from "../domain";
import { DomainError } from "@/lib/domain-error";
export const MAX_PLAN_LINES = 100;
export const MAX_IMPORT_ROWS = 1100;
export const MAX_CSV_BYTES = 1_500_000;
export const CSV_HEADERS = ["chave", "grupo", "descricao", "tipo", "mes", "valor", "vencimento", "pago", "versao"];
export const lineInput = z.object({ id: z.uuid(), name: z.string().trim().min(1).max(120), groupName: z.string().trim().max(120), kind: z.enum(["income", "expense"]) });
export const editLineInput = lineInput.extend({ previousName: z.string().max(120), previousGroupName: z.string().max(120) });
const amount = z.string().max(24).transform((v, ctx) => {
  if (!v.trim()) return null;
  try { return parseMoney(v); } catch { ctx.addIssue({ code: "custom", message: "Valor inválido." }); return z.NEVER; }
});
export const valueInput = z.object({ lineId: z.uuid(), month: monthInput, expectedVersion: z.coerce.number().int().nonnegative(), amountMinor: amount, dueOn: z.union([civilDate, z.literal("")]).transform(v => v || null), paid: z.enum(["sim", "nao"]).transform(v => v === "sim") })
  .refine(v => !v.dueOn || v.dueOn.startsWith(v.month), "O vencimento deve pertencer ao mês.")
  .refine(v => v.amountMinor !== null || (!v.dueOn && !v.paid), "Valor vazio não pode ter vencimento ou indicação de pago.");
export type ImportRow = { key: string; name: string; groupName: string; kind: "income" | "expense"; month: string; amountMinor: string | null; dueOn: string | null; paid: boolean; expectedVersion: number };
export function planMonths(from: string, count = 6) {
  monthInput.parse(from);
  const d = new Date(`${from}-01T12:00:00Z`), result: string[] = [];
  for (let i = 0; i < count && d.getUTCFullYear() <= 2199; i++) { result.push(d.toISOString().slice(0, 7)); d.setUTCMonth(d.getUTCMonth() + 1); }
  return result;
}
// Bounded RFC-style CSV reader, with explicit separator and strict quote handling.
function csvRows(input: string, separator: string) {
  if (new TextEncoder().encode(input).length > MAX_CSV_BYTES) throw new DomainError("Use um CSV de até 1,5 MB.");
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false, closed = false;
  const field = () => { row.push(cell); cell = ""; closed = false; if (row.length > CSV_HEADERS.length) throw new DomainError("O CSV tem colunas a mais."); };
  const record = () => { field(); if (row.some(v => v !== "")) rows.push(row); row = []; if (rows.length > MAX_IMPORT_ROWS + 1) throw new DomainError("Use até 1.100 registros por importação."); };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { quoted = false; closed = true; } } else cell += ch; }
    else if (ch === separator) field(); else if (ch === "\n") record();
    else if (ch === '"' && !cell && !closed) quoted = true;
    else { if (closed || ch === '"') throw new DomainError("Confira as aspas do CSV."); cell += ch; }
  }
  if (quoted) throw new DomainError("O CSV tem aspas não fechadas.");
  if (cell || row.length || closed) record();
  return rows;
}
const dangerous = /^[=+\-@'\t\r\n]/;
const unescapeText = (s: string) => s.startsWith("'") && dangerous.test(s.slice(1)) ? s.slice(1) : s;
export function parsePlanCsv(text: string): ImportRow[] {
  const first = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0];
  const separator = [";", ","].find(sep => first === CSV_HEADERS.join(sep) || first === CSV_HEADERS.map(h => `"${h}"`).join(sep));
  if (!separator) throw new DomainError("Use o cabeçalho do modelo CSV do planejamento.");
  const rows = csvRows(text, separator), header = rows.shift();
  if (!header || header.join(";") !== CSV_HEADERS.join(";")) throw new DomainError("Use o modelo CSV do planejamento, com as colunas na ordem original.");
  if (!rows.length) throw new DomainError("O arquivo não tem registros para importar.");
  const keys = new Set<string>(), metadata = new Map<string, string>();
  const result = rows.map((cells, i): ImportRow => {
    try {
      if (cells.length !== CSV_HEADERS.length) throw new Error();
      const [key, groupName, name, kind, month, value, dueOn, paid, version] = cells.map(unescapeText);
      if (!/^[a-z0-9_-]{1,80}$/.test(key) || !/^\d+$/.test(version) || !["receita", "despesa"].includes(kind)) throw new Error();
      const line = lineInput.omit({ id: true }).parse({ name, groupName, kind: kind === "receita" ? "income" : "expense" });
      const { lineId, ...v } = valueInput.parse({ lineId: "00000000-0000-4000-8000-000000000000", month, amountMinor: value, dueOn, paid, expectedVersion: version }); void lineId;
      const identity = `${key}:${month}`;
      if (keys.has(identity)) throw new Error(); keys.add(identity);
      const meta = JSON.stringify(line); if (metadata.has(key) && metadata.get(key) !== meta) throw new Error(); metadata.set(key, meta);
      return { key, ...line, ...v };
    } catch { throw new DomainError(`Confira o registro ${i + 2}: campos inválidos, chave/mês repetido ou descrição divergente para a mesma chave.`); }
  });
  if (metadata.size > MAX_PLAN_LINES) throw new DomainError("Use até 100 linhas de planejamento.");
  return result;
}
export function exportPlanMatrix(rows: ImportRow[]): string[][] {
  const text = (v: string) => dangerous.test(v) ? `'${v}` : v;
  return [CSV_HEADERS, ...rows.map(r => [r.key, text(r.groupName), text(r.name), r.kind === "income" ? "receita" : "despesa", r.month, r.amountMinor === null ? "" : moneyField(r.amountMinor), r.dueOn ?? "", r.paid ? "sim" : "nao", String(r.expectedVersion)])];
}
export function exportPlanCsv(rows: ImportRow[]) {
  const [header, ...data] = exportPlanMatrix(rows);
  return "\uFEFF" + [header.join(";"), ...data.map(row => row.map(v => `"${v.replaceAll('"', '""')}"`).join(";"))].join("\r\n") + "\r\n";
}
export function totals(values: { kind: "income" | "expense"; amountMinor: string | null }[]) {
  const income = values.filter(v => v.kind === "income").reduce((s, v) => s + BigInt(v.amountMinor ?? "0"), 0n), expense = values.filter(v => v.kind === "expense").reduce((s, v) => s + BigInt(v.amountMinor ?? "0"), 0n);
  return { income: income.toString(), expense: expense.toString(), remaining: (income - expense).toString() };
}
// Validation for stored preview data, independent of the browser form and database JSON typing.
export const storedRows = z.array(z.object({ key: z.string().regex(/^[a-z0-9_-]{1,80}$/), name: z.string().min(1).max(120), groupName: z.string().max(120), kind: z.enum(["income", "expense"]), month: monthInput, amountMinor: z.string().regex(/^\d+$/).refine(v => BigInt(v) <= MAX_MONEY_MINOR).nullable(), dueOn: civilDate.nullable(), paid: z.boolean(), expectedVersion: z.number().int().nonnegative() }).refine(v => !v.dueOn || v.dueOn.startsWith(v.month)).refine(v => v.amountMinor !== null || (!v.dueOn && !v.paid))).min(1).max(MAX_IMPORT_ROWS);
