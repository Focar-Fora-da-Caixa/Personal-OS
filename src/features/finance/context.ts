import "server-only";
import { dailyContext } from "@/features/daily/context";
import { ensureFinanceDefaults } from "./repository";
export async function financeContext() {
  const context = await dailyContext();
  await ensureFinanceDefaults(context.db, context.userId);
  return context;
}
