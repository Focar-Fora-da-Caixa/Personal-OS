import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { monthRange } from "./domain";
import { budgetProgress, financialOccurrenceWindow, MAX_FINANCE_RULES, type budgetInput, type financeRuleInput } from "./planning-domain";
import { shiftDate } from "@/features/daily/domain";
type Database = MySql2Database<typeof s>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const conflict = () => new DomainError("Este planejamento financeiro mudou. Recarregue antes de salvar.");
async function ownerLock(tx: Tx, userId: string) {
  const [row] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  if (!row) throw new DomainError("Entre novamente para continuar.");
}
export async function saveBudget(db: Database, userId: string, input: z.infer<typeof budgetInput>) {
  await db.transaction(async tx => {
    await ownerLock(tx, userId);
    const [row] = await tx.select().from(s.financeBudgets).where(and(eq(s.financeBudgets.userId, userId), eq(s.financeBudgets.id, input.id)));
    if (input.expectedVersion > 0 && (!row || row.version !== input.expectedVersion)) throw conflict();
    const [category] = await tx.select().from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.id, input.categoryId)));
    if (!category || category.kind !== "expense" || (category.archivedAt && row?.categoryId !== category.id)) throw new DomainError("Escolha uma categoria de despesa ativa sua.");
    const month = `${input.month}-01`;
    if (row) {
      if (input.expectedVersion === 0) {
        if (row.version === 1 && row.month === month && row.categoryId === input.categoryId && row.amountMinor === input.amountMinor) return;
        throw conflict();
      }
      if (row.month !== month || row.categoryId !== input.categoryId) throw conflict();
      await tx.update(s.financeBudgets).set({ amountMinor: input.amountMinor, version: row.version + 1 }).where(and(eq(s.financeBudgets.userId, userId), eq(s.financeBudgets.id, row.id)));
    } else {
      const [duplicate] = await tx.select({ id: s.financeBudgets.id }).from(s.financeBudgets).where(and(eq(s.financeBudgets.userId, userId), eq(s.financeBudgets.month, month), eq(s.financeBudgets.categoryId, input.categoryId)));
      if (duplicate) throw new DomainError("Essa categoria já tem um orçamento neste mês. Edite ou reative o orçamento existente.");
      await tx.insert(s.financeBudgets).values({ id: input.id, userId, month, categoryId: input.categoryId, amountMinor: input.amountMinor });
    }
  });
}
export async function toggleBudget(db: Database, userId: string, id: string, version: number, active: boolean) {
  await db.transaction(async tx => {
    await ownerLock(tx, userId); const [row] = await tx.select().from(s.financeBudgets).where(and(eq(s.financeBudgets.userId, userId), eq(s.financeBudgets.id, id)));
    if (!row || row.version !== version) throw conflict();
    await tx.update(s.financeBudgets).set({ active, version: version + 1 }).where(and(eq(s.financeBudgets.userId, userId), eq(s.financeBudgets.id, id)));
  });
}
export async function readBudgets(db: Database, userId: string, month: string, today: string) {
  const range = monthRange(month);
  return db.transaction(async tx => {
    const [budgets, paid, planned] = await Promise.all([
      tx.select().from(s.financeBudgets).where(and(eq(s.financeBudgets.userId, userId), eq(s.financeBudgets.month, range.start))).orderBy(desc(s.financeBudgets.active), asc(s.financeBudgets.createdAt)),
      tx.select({ categoryId: s.financeTransactions.categoryId, total: sql<string>`SUM(${s.financeTransactions.amountMinor})` }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.kind, "expense"), eq(s.financeTransactions.status, "settled"), gte(s.financeTransactions.settledOn, range.start), lt(s.financeTransactions.settledOn, range.endExclusive), lte(s.financeTransactions.settledOn, today))).groupBy(s.financeTransactions.categoryId),
      tx.select({ categoryId: s.financeTransactions.categoryId, total: sql<string>`SUM(${s.financeTransactions.amountMinor})` }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.kind, "expense"), eq(s.financeTransactions.status, "planned"), gte(s.financeTransactions.occurredOn, range.start), lt(s.financeTransactions.occurredOn, range.endExclusive))).groupBy(s.financeTransactions.categoryId),
    ]);
    return budgets.map(b => { const spent = String(paid.find(p => p.categoryId === b.categoryId)?.total ?? "0"), pending = String(planned.find(p => p.categoryId === b.categoryId)?.total ?? "0"); return { ...b, paid: spent, planned: pending, ...budgetProgress(b.amountMinor, spent, pending) }; });
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
export function listFinancialRules(db: Database, userId: string) { return db.select().from(s.financeRecurrenceRules).where(eq(s.financeRecurrenceRules.userId, userId)).orderBy(desc(s.financeRecurrenceRules.createdAt)); }
export async function saveFinancialRule(db: Database, userId: string, today: string, weekStartsOn: number, input: z.infer<typeof financeRuleInput>) {
  await db.transaction(async tx => {
    await ownerLock(tx, userId);
    const [row] = await tx.select().from(s.financeRecurrenceRules).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.id, input.id)));
    if ((row?.version ?? 0) !== input.expectedVersion) throw conflict();
    if (!row && input.startsOn < today) throw new DomainError("Comece hoje ou em uma data futura. A série não gera lançamentos retroativos.");
    if (row && row.startsOn !== input.startsOn) throw conflict();
    const [account] = await tx.select().from(s.financeAccounts).where(and(eq(s.financeAccounts.userId, userId), eq(s.financeAccounts.id, input.accountId)));
    const [category] = await tx.select().from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.id, input.categoryId)));
    if (!account || account.archivedAt || account.openingDate > (row ? today : input.startsOn) || !category || category.archivedAt || category.kind !== input.kind) throw new DomainError("Escolha uma conta e categoria ativas suas, compatíveis com a série.");
    const { id, expectedVersion, ...values } = input; void expectedVersion;
    if (row) await tx.update(s.financeRecurrenceRules).set({ ...values, version: row.version + 1 }).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.id, id)));
    else {
      const [count] = await tx.select({ total: sql<number>`COUNT(*)` }).from(s.financeRecurrenceRules).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.active, true), or(isNull(s.financeRecurrenceRules.endsOn), gte(s.financeRecurrenceRules.endsOn, today))));
      if (Number(count.total) >= MAX_FINANCE_RULES) throw new DomainError("Pause uma série antes de criar outra. O limite inicial é de 50 séries ativas.");
      await tx.insert(s.financeRecurrenceRules).values({ ...values, id, userId, weekStartsOn, nextGenerationOn: input.startsOn });
    }
  });
}
export async function toggleFinancialRule(db: Database, userId: string, id: string, version: number, active: boolean, today: string) {
  await db.transaction(async tx => {
    await ownerLock(tx, userId); const [row] = await tx.select().from(s.financeRecurrenceRules).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.id, id)));
    if (!row || row.version !== version) throw conflict();
    if (active && !row.active) { const [count] = await tx.select({ total: sql<number>`COUNT(*)` }).from(s.financeRecurrenceRules).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.active, true), or(isNull(s.financeRecurrenceRules.endsOn), gte(s.financeRecurrenceRules.endsOn, today)))); if (Number(count.total) >= MAX_FINANCE_RULES) throw new DomainError("Pause outra série antes de reativar esta."); }
    await tx.update(s.financeRecurrenceRules).set({ active, version: version + 1 }).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.id, id)));
  });
}
export async function materializeFinancialRules(db: Database, userId: string, today: string) {
  await db.transaction(async tx => {
    await ownerLock(tx, userId);
    const rules = await tx.select().from(s.financeRecurrenceRules).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.active, true), or(isNull(s.financeRecurrenceRules.endsOn), gte(s.financeRecurrenceRules.endsOn, today)))).orderBy(asc(s.financeRecurrenceRules.id));
    for (const rule of rules) {
      const [account] = await tx.select().from(s.financeAccounts).where(and(eq(s.financeAccounts.userId, userId), eq(s.financeAccounts.id, rule.accountId)));
      const [category] = await tx.select().from(s.financeCategories).where(and(eq(s.financeCategories.userId, userId), eq(s.financeCategories.id, rule.categoryId)));
      if (!account || account.archivedAt || !category || category.archivedAt || category.kind !== rule.kind) continue;
      const window = financialOccurrenceWindow(rule, today);
      if (window.from > window.until) continue;
      const existing = await tx.select({ date: s.financeTransactions.recurrenceDate }).from(s.financeTransactions).where(and(eq(s.financeTransactions.userId, userId), eq(s.financeTransactions.recurrenceRuleId, rule.id), gte(s.financeTransactions.recurrenceDate, window.from), lte(s.financeTransactions.recurrenceDate, window.until)));
      const known = new Set(existing.map(e => e.date));
      const additions = window.dates.filter(date => !known.has(date)).map(date => ({ id: randomUUID(), userId, accountId: rule.accountId, categoryId: rule.categoryId, recurrenceRuleId: rule.id, recurrenceDate: date, description: rule.description, amountMinor: rule.amountMinor, kind: rule.kind, status: "planned" as const, occurredOn: date, settledOn: null, notes: rule.notes }));
      if (additions.length) {
        await tx.insert(s.financeTransactions).values(additions);
        await tx.insert(s.financeEvents).values(additions.map(entry => ({ id: randomUUID(), userId, transactionId: entry.id, transactionVersion: 1, kind: "created" as const, snapshot: { kind: entry.kind, transferId: null, accountId: entry.accountId, categoryId: entry.categoryId, description: entry.description, amountMinor: entry.amountMinor, status: entry.status, occurredOn: entry.occurredOn, settledOn: null, notes: entry.notes } })));
      }
      await tx.update(s.financeRecurrenceRules).set({ nextGenerationOn: shiftDate(window.until, 1) }).where(and(eq(s.financeRecurrenceRules.userId, userId), eq(s.financeRecurrenceRules.id, rule.id)));
    }
  });
}
