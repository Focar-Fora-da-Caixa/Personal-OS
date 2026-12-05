import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import Link from "next/link";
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
  return <><div className="page-heading"><div><p className="eyebrow">Seus próximos meses</p><h1>Planejamento financeiro.</h1><p>Veja os compromissos, as entradas esperadas e o que pode sobrar em cada mês.</p></div></div><FinanceNav />
    {query.notice === "imported" && <p role="status" className="form-success">Planejamento importado. Os saldos das contas foram preservados.</p>}{query.notice === "saved" && <p role="status" className="form-success">Valor do mês salvo.</p>}
    <div className="plan-toolbar"><form method="get" className="finance-month"><label>Primeiro mês da grade<input name="from" type="month" defaultValue={from} min="1900-01" max="2199-12" required /></label><button className="button quiet">Ver meses</button></form><a className="button quiet" href="/api/finance/plan/export">Exportar planejamento CSV</a></div>
    <p className="field-help">Planejamento e indicação de pago não alteram o saldo das contas. Para registrar um pagamento efetivo, use <Link className="text-link" href="/finance/entries/new">Novo lançamento</Link>.</p>
    {data.lines.length ? <PlanMatrix {...data} months={planMonths(from)} /> : <section className="panel"><h2>Uma visão do mês que vem.</h2><p className="panel-copy">Crie seu primeiro item ou importe um CSV no modelo do app. A grade começa vazia, com seus próprios compromissos.</p></section>}
    <div className="finance-manage-grid plan-manage"><section className="panel"><h2>Novo item do planejamento</h2><NewPlanLineForm id={randomUUID()} /></section><section className="panel"><h2>Trazer uma planilha</h2><p className="panel-copy">Nesta etapa, a troca é por arquivo. Para escolher um arquivo Google e usar uma aba de dados, abra Google Sheets nas seções de finanças. A sincronização automática ainda não está disponível.</p><PlanImportForm /><a className="text-link" href="/api/finance/plan/export?template=1">Baixar modelo CSV</a><p className="field-help">Para editar no Google Sheets e trazer de volta, preserve as colunas chave e versão. A prévia mostrará os registros antes da confirmação.</p></section></div><p className="record-management-link"><RemovalLink kind="plan-line" /></p></>;
}
