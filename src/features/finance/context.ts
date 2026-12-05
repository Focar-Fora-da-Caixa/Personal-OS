import "server-only";
import { materializeFinancialRules } from "./planning-repository";
import { dailyContext } from "@/features/daily/context";
export async function financeContext() {
  const context = await dailyContext();
  await materializeFinancialRules(context.db, context.userId, context.today);
  return context;
}
