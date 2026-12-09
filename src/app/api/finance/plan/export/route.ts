import { PRODUCT_FILE_PREFIX } from "@/lib/product";
import { getUserSession } from "@/lib/auth/server";
import { dailyContext } from "@/features/daily/context";
import { exportPlanCsv } from "@/features/finance/plan/domain";
import { readPlan, rowsForExport } from "@/features/finance/plan/repository";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const current = await getUserSession();
  if (!current) return new Response("Entre para exportar seu planejamento.", { status: 401, headers: { "Cache-Control": "no-store" } });
  const template = new URL(request.url).searchParams.get("template") === "1";
  const { db, today } = await dailyContext();
  const rows = template ? [] : rowsForExport(await readPlan(db, current.user.id), today.slice(0, 7));
  return new Response(exportPlanCsv(rows), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${PRODUCT_FILE_PREFIX}-planejamento${template ? '-modelo' : ''}.csv"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}
