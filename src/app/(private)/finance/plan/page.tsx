import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input } from "@/components/ui/form-controls";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import { dailyContext } from "@/features/daily/context";
import { FinanceNav } from "@/features/finance/components/views";
import { monthInput } from "@/features/finance/domain";
import { planMonths } from "@/features/finance/plan/domain";
import { readPlan } from "@/features/finance/plan/repository";
import { PlanMatrix } from "@/features/finance/plan/matrix";
import { NewPlanLineForm, PlanImportForm } from "@/features/finance/plan/forms";
export default async function FinancePlanPage({ searchParams }: { searchParams: Promise<{ from?: string; notice?: string }> }) {
  const { db, userId, today } = await dailyContext(), query = await searchParams;
  const from = monthInput.safeParse(query.from).data ?? today.slice(0, 7), data = await readPlan(db, userId);
  return <><PageHeader><div><h1>Planejamento financeiro.</h1></div></PageHeader><FinanceNav />
    {query.notice === "imported" && <FormMessage tone="success" role="status">Planejamento importado. Os saldos das contas foram preservados.</FormMessage>}{query.notice === "saved" && <FormMessage tone="success" role="status">Valor do mês salvo.</FormMessage>}
    <div className="plan-toolbar"><form method="get" className="finance-month"><Field>Primeiro mês da grade<Input name="from" type="month" defaultValue={from} min="1900-01" max="2199-12" required /></Field><ActionButton type="submit">Ver meses</ActionButton></form><NativeActionLink indicator={false}  href="/api/finance/plan/export">Exportar planejamento CSV</NativeActionLink></div>
    <ContextHelp label="Como funciona">Planejamento e indicação de pago não alteram o saldo das contas. Para registrar um pagamento efetivo, use <ActionLink  href="/finance/entries/new">Novo lançamento</ActionLink>.</ContextHelp>
    {data.lines.length ? <PlanMatrix {...data} months={planMonths(from)} /> : <EmptyState title={<>Nenhum item no planejamento</>}><p className="panel-copy">Adicione um item ou importe uma planilha.</p></EmptyState>}
    <div className="finance-manage-grid plan-manage"><Panel><h2>Novo item do planejamento</h2><NewPlanLineForm id={randomUUID()} /></Panel><Panel><div className="heading-with-help"><h2>Trazer uma planilha</h2><ContextHelp label="Trazer uma planilha">Importe um CSV ou conecte sua planilha em Google Sheets.</ContextHelp></div><PlanImportForm /><NativeActionLink  href="/api/finance/plan/export?template=1">Baixar modelo CSV</NativeActionLink><ContextHelp label="Trazer uma planilha">Preserve as colunas chave e versão ao editar o arquivo. Confira a prévia antes de importar.</ContextHelp></Panel></div><p className="record-management-link"><RemovalLink kind="plan-line" /></p></>;
}
