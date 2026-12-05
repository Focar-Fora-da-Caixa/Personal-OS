import "server-only";
import { materializeFinancialRules } from "./planning-repository";
import { dailyContext } from "@/features/daily/context";
import { ensureFinanceDefaults } from "./repository";
export async function financeContext() {
  const context = await dailyContext();
  await ensureFinanceDefaults(context.db, context.userId);
  await materializeFinancialRules(context.db, context.userId, context.today);
  return context;
}
