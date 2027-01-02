import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { monthRange, savingsMetrics, type accountInput, type categoryInput, type entryInput, type transferInput } from "./domain";

type Database = MySql2Database<typeof s>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Entry = typeof s.financeTransactions.$inferSelect;
const conflict = () => new DomainError("Este registro financeiro mudou. Recarregue antes de salvar.");
async function lockOwner(tx: Transaction, userId: string) {
  const [person] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  if (!person) throw new DomainError("Entre novamente para continuar.");
}
export async function ensureFinanceDefaults(db: Database, userId: string) {
  const [ready] = await db.select({ id: s.financeCategories.id }).from(s.financeCategories).where(eq(s.financeCategories.userId, userId)).limit(1);
  if (ready) return;
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [exists] = await tx.select({ id: s.financeCategories.id }).from(s.financeCategories).where(eq(s.financeCategories.userId, userId)).limit(1);
    if (exists) return;
    await tx.insert(s.financeCategories).values([
      ...["Salário", "Outras receitas"].map(name => ({ id: randomUUID(), userId, name, kind: "income" as const })),
      ...["Moradia", "Alimentação", "Transporte", "Saúde", "Outras despesas"].map(name => ({ id: randomUUID(), userId, name, kind: "expense" as const })),
    ]);
  });
}
export async function financeOptions(db: Database, userId: string) {
  const [accounts, categories] = await Promise.all([
    db.select().from(s.financeAccounts).where(eq(s.financeAccounts.userId, userId)).orderBy(asc(s.financeAccounts.archivedAt), asc(s.financeAccounts.name)),
    db.select().from(s.financeCategories).where(eq(s.financeCategories.userId, userId)).orderBy(asc(s.financeCategories.archivedAt), asc(s.financeCategories.kind), asc(s.financeCategories.name)),
  ]);
  return { accounts, categories };
}
export async function saveAccount(db: Database, userId: string, today: string, input: z.infer<typeof accountInput>) {
  if (input.openingDate > today) throw new DomainError("O saldo inicial deve ter uma data até hoje.");
  const id = input.id || randomUUID();
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [row] = await tx.select().from(s.financeAccounts).where(and(eq(s.financeAccounts.userId, userId), eq(s.financeAccounts.id, id)));
    const values = { name: input.name, kind: input.kind, openingDate: input.openingDate, openingBalanceMinor: input.openingBalanceMinor, isReserve: input.isReserve === "yes" };
    if (input.expectedVersion === 0) {
      if (row) { if (row.version === 1 && Object.entries(values).every(([key, value]) => row[key as keyof typeof values] === value)) return; throw conflict(); }
      await tx.insert(s.financeAccounts).values({ id, userId, ...values }); return;
    }
    if (!row || row.version !== input.expectedVersion || row.archivedAt) throw conflict();
    if (row.openingDate !== input.openingDate || row.openingBalanceMinor !== input.openingBalanceMinor) {
      const [used] = await tx.select({ id: s.financeTransactions.id }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.accountId, id))).limit(1);
      if (used) throw new DomainError("Esta conta já tem lançamentos. O saldo e a data iniciais foram preservados; corrija os lançamentos necessários.");
    }
    await tx.update(s.financeAccounts).set({ ...values, version: row.version + 1 }).where(and(eq(s.financeAccounts.userId, userId), eq(s.financeAccounts.id, id)));
  });
  return id;
}
export async function saveCategory(db: Database, userId: string, input: z.infer<typeof categoryInput>) {
  const id = input.id || randomUUID();
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [row] = await tx.select().from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.id, id)));
    const [duplicate] = await tx.select({ id: s.financeCategories.id }).from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.name, input.name), eq(s.financeCategories.kind, input.kind)));
    if (duplicate && duplicate.id !== id) throw new DomainError("Já existe uma categoria desse tipo com esse nome.");
    if (input.expectedVersion === 0) {
      if (row) { if (row.version === 1 && row.name === input.name && row.kind === input.kind) return; throw conflict(); }
      await tx.insert(s.financeCategories).values({ id, userId, name: input.name, kind: input.kind }); return;
    }
    if (!row || row.version !== input.expectedVersion || row.archivedAt) throw conflict();
    if (row.kind !== input.kind) {
      const [used] = await tx.select({ id: s.financeTransactions.id }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.categoryId, id))).limit(1);
      if (used) throw new DomainError("Uma categoria com lançamentos não pode mudar entre receita e despesa.");
    }
    await tx.update(s.financeCategories).set({ name: input.name, kind: input.kind, version: row.version + 1 }).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.id, id)));
  });
  return id;
}
export async function archiveFinanceItem(db: Database, userId: string, kind: "account" | "category", id: string, version: number, archive: boolean) {
  const table = kind === "account" ? s.financeAccounts : s.financeCategories;
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [row] = await tx.select().from(table).where(and(eq(table.userId, userId), eq(table.id, id)));
    if (!row || row.version !== version) throw conflict();
    await tx.update(table).set({ archivedAt: archive ? new Date() : null, version: row.version + 1 }).where(and(eq(table.userId, userId), eq(table.id, id)));
  });
}
async function ownedAccount(tx: Transaction, userId: string, id: string, date: string, currentId?: string) {
  const [account] = await tx.select().from(s.financeAccounts).where(and(eq(s.financeAccounts.userId, userId), eq(s.financeAccounts.id, id)));
  if (!account || account.currency !== "BRL" || (account.archivedAt && currentId !== id)) throw new DomainError("Escolha uma conta ativa sua.");
  if (date < account.openingDate) throw new DomainError("A data não pode ser anterior ao saldo inicial da conta.");
  return account;
}
function snapshot(entry: Pick<Entry, "kind" | "transferId" | "amountMinor" | "accountId" | "categoryId" | "description" | "status" | "occurredOn" | "settledOn" | "notes">) {
  const { kind, transferId, amountMinor, accountId, categoryId, description, status, occurredOn, settledOn, notes } = entry;
  return { kind, transferId, amountMinor, accountId, categoryId, description, status, occurredOn, settledOn, notes };
}
export async function audit(tx: Transaction, userId: string, entry: Entry, kind: "created" | "updated" | "void") {
  await tx.insert(s.financeEvents).values({ id: randomUUID(), userId, transactionId: entry.id, transactionVersion: entry.version, kind, snapshot: snapshot(entry) });
}
export async function saveEntry(db: Database, userId: string, today: string, input: z.infer<typeof entryInput>) {
  await db.transaction(tx => saveEntryInTransaction(tx, userId, today, input));
  return input.id;
}
export async function saveEntryInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, today: string, input: z.infer<typeof entryInput>) {
  if (!input.id) throw new DomainError("Reabra o formulário para registrar este lançamento.");
  if (input.status === "settled" && (!input.settledOn || input.settledOn > today)) throw new DomainError("O pagamento ou recebimento deve ter uma data até hoje.");
    await lockOwner(tx, userId);
    const [row] = await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, input.id)));
    if (row?.transferId || row?.status === "void") throw new DomainError("Este lançamento não pode ser editado isoladamente.");
    await ownedAccount(tx, userId, input.accountId, input.occurredOn, row?.accountId);
    if (input.settledOn) await ownedAccount(tx, userId, input.accountId, input.settledOn, row?.accountId);
    const [category] = await tx.select().from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.id, input.categoryId)));
    if (!category || category.kind !== input.kind || (category.archivedAt && row?.categoryId !== category.id)) throw new DomainError("Escolha uma categoria sua que corresponda ao tipo de lançamento.");
    const { id, expectedVersion, ...values } = input;
    if (expectedVersion === 0) {
      if (row) {
        if (row.version === 1 && JSON.stringify(snapshot(row)) === JSON.stringify(snapshot({ ...values, transferId: null, notes: values.notes }))) return;
        throw conflict();
      }
      await tx.insert(s.financeTransactions).values({ id, userId, ...values });
    } else {
      if (!row || row.version !== expectedVersion) throw conflict();
      await tx.update(s.financeTransactions).set({ ...values, version: row.version + 1 }).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, id)));
    }
    const [saved] = await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, id)));
    await audit(tx, userId, saved, expectedVersion === 0 ? "created" : "updated");

  return input.id;
}
export async function createTransfer(db: Database, userId: string, today: string, input: z.infer<typeof transferInput>) {
  if (input.occurredOn > today || input.fromAccountId === input.toAccountId) throw new DomainError("Use contas diferentes e uma data até hoje.");
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [existing] = await tx.select().from(s.financeTransfers).where(and(eq(s.financeTransfers.userId, userId), eq(s.financeTransfers.id, input.id)));
    if (existing) {
      if (existing.status === "settled" && Object.entries(input).every(([key, value]) => existing[key as keyof typeof input] === value)) return;
      throw conflict();
    }
    for (const id of [input.fromAccountId, input.toAccountId].sort()) await ownedAccount(tx, userId, id, input.occurredOn);
    await tx.insert(s.financeTransfers).values({ ...input, userId });
    for (const [kind, accountId] of [["transfer_out", input.fromAccountId], ["transfer_in", input.toAccountId]] as const) {
      const id = randomUUID();
      await tx.insert(s.financeTransactions).values({ id, userId, accountId, transferId: input.id, categoryId: null, description: input.description, amountMinor: input.amountMinor, kind, status: "settled", occurredOn: input.occurredOn, settledOn: input.occurredOn });
      const [row] = await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, id)));
      await audit(tx, userId, row, "created");
    }
  });
  return input.id;
}
export async function voidEntry(db: Database, userId: string, id: string, version: number) {
  await db.transaction(async tx => {
    await lockOwner(tx, userId);
    const [entry] = await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, id)));
    if (!entry || entry.version !== version || entry.status === "void") throw conflict();
    const rows = entry.transferId ? await tx.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.transferId, entry.transferId))) : [entry];
    if (entry.transferId) {
      if (rows.length !== 2 || rows.some(r => r.status !== "settled")) throw conflict();
      await tx.update(s.financeTransfers).set({ status: "void", version: sql`${s.financeTransfers.version} + 1` }).where(and(eq(s.financeTransfers.userId, userId), eq(s.financeTransfers.id, entry.transferId)));
    }
    for (const row of rows) {
      await tx.update(s.financeTransactions).set({ status: "void", version: row.version + 1 }).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, row.id)));
      await audit(tx, userId, { ...row, status: "void", version: row.version + 1 }, "void");
    }
  });
}
export async function readEntry(db: Database, userId: string, id: string) {
  const [entry] = await db.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.id, id)));
  if (!entry) return null;
  const history = await db.select().from(s.financeEvents).where(and(eq(s.financeEvents.userId, userId), eq(s.financeEvents.transactionId, id))).orderBy(desc(s.financeEvents.transactionVersion));
  return { entry, history };
}
export async function listEntries(db: Database, userId: string, month: string, page = 1) {
  const range = monthRange(month);
  return db.select().from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), sql`COALESCE(${s.financeTransactions.settledOn}, ${s.financeTransactions.occurredOn}) >= ${range.start}`, sql`COALESCE(${s.financeTransactions.settledOn}, ${s.financeTransactions.occurredOn}) < ${range.endExclusive}`))
    .orderBy(desc(sql`COALESCE(${s.financeTransactions.settledOn}, ${s.financeTransactions.occurredOn})`), desc(s.financeTransactions.createdAt), asc(s.financeTransactions.id)).limit(51).offset((page - 1) * 50);
}
export async function financeSummary(db: Database, userId: string, month: string, today: string) {
  const range = monthRange(month), last = new Date(`${range.endExclusive}T12:00:00Z`); last.setUTCDate(last.getUTCDate() - 1);
  const asOf = [today, last.toISOString().slice(0, 10)].sort()[0];
  return db.transaction(async tx => {
  const [[cash], [planned], accounts, movements] = await Promise.all([
    tx.select({ income: sql<string>`COALESCE(SUM(CASE WHEN ${s.financeTransactions.kind} = 'income' THEN ${s.financeTransactions.amountMinor} ELSE 0 END),0)`, expense: sql<string>`COALESCE(SUM(CASE WHEN ${s.financeTransactions.kind} = 'expense' THEN ${s.financeTransactions.amountMinor} ELSE 0 END),0)` }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.status, "settled"), gte(s.financeTransactions.settledOn, range.start), lt(s.financeTransactions.settledOn, range.endExclusive), lte(s.financeTransactions.settledOn, today))),
    tx.select({ income: sql<string>`COALESCE(SUM(CASE WHEN ${s.financeTransactions.kind} = 'income' THEN ${s.financeTransactions.amountMinor} ELSE 0 END),0)`, expense: sql<string>`COALESCE(SUM(CASE WHEN ${s.financeTransactions.kind} = 'expense' THEN ${s.financeTransactions.amountMinor} ELSE 0 END),0)` }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.status, "planned"), gte(s.financeTransactions.occurredOn, range.start), lt(s.financeTransactions.occurredOn, range.endExclusive))),
    tx.select().from(s.financeAccounts).where(and(eq(s.financeAccounts.userId, userId), lte(s.financeAccounts.openingDate, asOf))).orderBy(asc(s.financeAccounts.archivedAt), asc(s.financeAccounts.name)),
    tx.select({ accountId: s.financeTransactions.accountId, total: sql<string>`COALESCE(SUM(CASE WHEN ${s.financeTransactions.kind} IN ('income','transfer_in') THEN ${s.financeTransactions.amountMinor} ELSE -${s.financeTransactions.amountMinor} END),0)` }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.status, "settled"), lte(s.financeTransactions.settledOn, asOf))).groupBy(s.financeTransactions.accountId),
  ]);
  const balances = accounts.map(a => ({ ...a, balance: (BigInt(a.openingBalanceMinor) + BigInt(String(movements.find(m => m.accountId === a.id)?.total ?? "0"))).toString() }));
  const income = String(cash.income), expense = String(cash.expense);
  return { income, expense, plannedIncome: String(planned.income), plannedExpense: String(planned.expense), ...savingsMetrics(income, expense), asOf, balances,
    reserve: balances.filter(a => a.isReserve).reduce((total, a) => total + BigInt(a.balance), 0n).toString(), totalBalance: balances.reduce((total, a) => total + BigInt(a.balance), 0n).toString() };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
