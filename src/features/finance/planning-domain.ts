import { z } from "zod";
import { civilDate, shiftDate } from "@/features/daily/domain";
import { occurrenceDates, RECURRENCE_WINDOW_DAYS } from "@/features/routines/domain";
import { monthInput, moneyInput, parseMoney } from "./domain";
export const MAX_FINANCE_RULES = 50;
export const budgetInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().nonnegative(), month: monthInput, categoryId: z.uuid(), amountMinor: z.string().max(24).transform((value, ctx) => {
  try { return parseMoney(value); } catch { ctx.addIssue({ code: "custom", message: "Use um valor em reais, como 500,00." }); return z.NEVER; }
}) });
const fields = { id: z.uuid(), expectedVersion: z.coerce.number().int().nonnegative(), accountId: z.uuid(), categoryId: z.uuid(), description: z.string().trim().min(1).max(240), notes: z.string().trim().max(10000), amountMinor: moneyInput, kind: z.enum(["income", "expense"]), frequency: z.enum(["daily", "weekdays", "monthly"]), interval: z.coerce.number().int().min(1).max(365), weekdays: z.array(z.coerce.number().int().min(0).max(6)).max(7).transform(v => [...new Set(v)]), monthDay: z.coerce.number().int().min(1).max(31), startsOn: civilDate, endsOn: z.union([civilDate, z.literal("")]).transform(v => v || null) };
export const financeRuleInput = z.object(fields).refine(v => !v.endsOn || v.endsOn >= v.startsOn).refine(v => v.frequency !== "weekdays" || v.weekdays.length > 0);
export const togglePlanningInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), active: z.enum(["yes", "no"]) });
export type FinanceRuleDates = { startsOn: string; endsOn: string | null; frequency: "daily" | "weekdays" | "monthly"; interval: number; weekdays: number[]; monthDay: number; weekStartsOn: number; nextGenerationOn: string };
export function financialOccurrenceWindow(rule: FinanceRuleDates, today: string) {
  const from = [today, rule.startsOn, rule.nextGenerationOn].sort().at(-1)!;
  const until = [shiftDate(today, RECURRENCE_WINDOW_DAYS - 1), rule.endsOn ?? "2199-12-31", "2199-12-31"].sort()[0];
  return { from, until, dates: from > until ? [] : occurrenceDates(rule, from, until) };
}
export function budgetProgress(limit: string, paid: string, planned: string) {
  const total = BigInt(limit), spent = BigInt(paid), pending = BigInt(planned), remaining = total - spent;
  const percentage = total === 0n ? spent > 0n ? 100 : 0 : Number(spent * 100n / total > 100n ? 100n : spent * 100n / total);
  return { remaining: remaining.toString(), projectedRemaining: (remaining - pending).toString(), percentage, over: remaining < 0n };
}
