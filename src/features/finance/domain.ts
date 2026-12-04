import { z } from "zod";
import { civilDate } from "@/features/daily/domain";

export const MAX_MONEY_MINOR = 99_999_999_999_999n;
export function parseMoney(value: string, signed = false) {
  const text = value.trim(), negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  if ((negative && !signed) || !/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(unsigned) || text.length > 24) throw new Error("Valor inválido. Use, por exemplo, 1.250,50.");
  const [whole, fraction = ""] = unsigned.replaceAll(".", "").split(",");
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (minor > MAX_MONEY_MINOR) throw new Error("Valor acima do limite permitido.");
  return ((negative ? -1n : 1n) * minor).toString();
}
function moneySchema(signed = false) {
  return z.string().max(24).transform((v, ctx) => {
    try { return parseMoney(v, signed); } catch { ctx.addIssue({ code: "custom", message: "Use um valor em reais, como 1.250,50." }); return z.NEVER; }
  });
}
export const moneyInput = moneySchema().refine(v => BigInt(v) > 0n, "Informe um valor maior que zero.");
const entity = { id: z.union([z.uuid(), z.literal("")]), expectedVersion: z.coerce.number().int().nonnegative() };
export const accountInput = z.object({ ...entity, name: z.string().trim().min(1).max(120), kind: z.enum(["checking", "cash", "savings", "investment"]), openingBalanceMinor: moneySchema(true), openingDate: civilDate, isReserve: z.enum(["yes", "no"]).default("no") });
export const categoryInput = z.object({ ...entity, name: z.string().trim().min(1).max(120), kind: z.enum(["income", "expense"]) });
export const entryInput = z.object({ ...entity, id: z.uuid(), accountId: z.uuid(), categoryId: z.uuid(), description: z.string().trim().min(1).max(240), amountMinor: moneyInput, kind: z.enum(["income", "expense"]), status: z.enum(["planned", "settled"]), occurredOn: civilDate, settledOn: z.union([civilDate, z.literal("")]).transform(v => v || null), notes: z.string().trim().max(10000) }).refine(v => v.status !== "settled" || v.settledOn, { path: ["settledOn"], message: "Informe a data do pagamento ou recebimento." }).refine(v => v.status !== "planned" || !v.settledOn, { path: ["settledOn"], message: "Lançamentos previstos não têm data de pagamento." });
export const transferInput = z.object({ id: z.uuid(), fromAccountId: z.uuid(), toAccountId: z.uuid(), amountMinor: moneyInput, occurredOn: civilDate, description: z.string().trim().min(1).max(240) }).refine(v => v.fromAccountId !== v.toAccountId, { message: "Escolha duas contas diferentes." });
export const versionInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive() });
export const archiveInput = versionInput.extend({ operation: z.enum(["archive", "restore"]) });
export const monthInput = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine(v => civilDate.safeParse(`${v}-01`).success);
export function monthRange(month: string) {
  monthInput.parse(month);
  const start = `${month}-01`, date = new Date(`${start}T12:00:00Z`); date.setUTCMonth(date.getUTCMonth() + 1);
  return { start, endExclusive: date.toISOString().slice(0, 10) };
}
export function moneyText(value: string | bigint) {
  const n = BigInt(value), abs = n < 0n ? -n : n;
  return `${n < 0n ? "-" : ""}R$ ${(abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${(abs % 100n).toString().padStart(2, "0")}`;
}
export function moneyField(value: string) {
  const n = BigInt(value), abs = n < 0n ? -n : n;
  return `${n < 0n ? "-" : ""}${abs / 100n},${(abs % 100n).toString().padStart(2, "0")}`;
}
export function savingsMetrics(income: string, expense: string) {
  const received = BigInt(income), spent = BigInt(expense), net = received - spent;
  const basisPoints = received ? (net < 0n ? -1n : 1n) * (((net < 0n ? -net : net) * 10000n + received / 2n) / received) : null;
  return { net: net.toString(), reference: ((received * 20n + 50n) / 100n).toString(), rate: basisPoints === null ? null : `${basisPoints < 0n ? "-" : ""}${(basisPoints < 0n ? -basisPoints : basisPoints) / 100n},${((basisPoints < 0n ? -basisPoints : basisPoints) % 100n).toString().padStart(2, "0")}%` };
}
export const accountKinds = { checking: "Conta corrente", cash: "Dinheiro", savings: "Poupança", investment: "Investimento" };
export const entryKinds = { income: "Receita", expense: "Despesa", transfer_in: "Transferência recebida", transfer_out: "Transferência enviada" };
export const entryStatuses = { planned: "Previsto", settled: "Liquidado", void: "Cancelado" };
