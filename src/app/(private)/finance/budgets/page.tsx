import { Panel } from "@/components/ui/panel";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input } from "@/components/ui/form-controls";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { readBudgets } from "@/features/finance/planning-repository";
import { monthInput, moneyText } from "@/features/finance/domain";
import { BudgetForm, PlanningToggleForm } from "@/features/finance/components/planning-forms";
import { FinanceNav, MoneyStat } from "@/features/finance/components/views";
export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { db, userId, today } = await financeContext();
  const month = monthInput.safeParse((await searchParams).month).data ?? today.slice(0, 7);
  const [budgets, { categories }] = await Promise.all([readBudgets(db, userId, month, today), financeOptions(db, userId)]);
  const active = budgets.filter(b => b.active), total = active.reduce((s, b) => s + BigInt(b.amountMinor), 0n).toString(), spent = active.reduce((s, b) => s + BigInt(b.paid), 0n).toString();
  const available = categories.filter(c => c.kind === "expense" && !c.archivedAt && !budgets.some(b => b.categoryId === c.id));
  return <><PageHeader><div><h1>Orçamento do mês.</h1></div></PageHeader><FinanceNav />
    <form className="finance-month" method="get"><Field>Mês do orçamento<Input name="month" type="month" defaultValue={month} min="1900-01" max="2199-12" required /></Field><ActionButton type="submit">Ver orçamento</ActionButton></form>
    <dl className="finance-metrics budget-metrics"><MoneyStat title="Limites ativos" value={total} /><MoneyStat title="Pago nas categorias orçadas" value={spent} /><MoneyStat title="Margem após os pagamentos" value={(BigInt(total) - BigInt(spent)).toString()} /></dl>
    <div className="finance-manage-grid budget-grid"><Panel><h2>Definir orçamento</h2>{available.length ? <BudgetForm id={randomUUID()} month={month} categories={available} /> : <ContextHelp label="Definir orçamento">As categorias disponíveis já têm orçamento neste mês. Edite ou reative um limite existente; novas categorias podem ser criadas em Categorias.</ContextHelp>}<ContextHelp label="Definir orçamento">O orçamento não cria despesa nem movimenta dinheiro. A barra considera pagamentos; as previsões aparecem separadas.</ContextHelp></Panel><div className="stack">
    {!budgets.length && <Panel><div className="heading-with-help"><h2>Nenhum orçamento</h2><ContextHelp label="Comece por uma categoria">Defina quanto pretende gastar neste mês. Seus lançamentos atualizam o acompanhamento automaticamente.</ContextHelp></div></Panel>}
    {budgets.map(b => <Panel key={b.id} className={`budget-card ${b.active ? "" : "budget-inactive"}`}><PanelHeader><h2>{categories.find(c => c.id === b.categoryId)?.name ?? "Categoria"}</h2><span className="muted">{b.active ? b.over ? "Limite ultrapassado" : "Em acompanhamento" : "Orçamento retirado"}</span></PanelHeader><div className="budget-progress" role="progressbar" aria-label={`Limite utilizado de ${categories.find(c => c.id === b.categoryId)?.name ?? "categoria"}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={b.percentage} aria-valuetext={`${moneyText(b.paid)} pagos de ${moneyText(b.amountMinor)}`}><span style={{ width: `${b.percentage}%` }} /></div><dl className="budget-values"><div><dt>Limite</dt><dd>{moneyText(b.amountMinor)}</dd></div><div><dt>Pago</dt><dd>{moneyText(b.paid)}</dd></div><div><dt>Ainda previsto</dt><dd>{moneyText(b.planned)}</dd></div><div><dt>{b.over ? "Acima do limite" : "Restante após pagamentos"}</dt><dd>{moneyText(b.over ? (-BigInt(b.remaining)).toString() : b.remaining)}</dd></div></dl><p className="field-help">Margem após as previsões: {moneyText(b.projectedRemaining)}.</p><details><summary>Editar limite</summary><BudgetForm key={b.version} id={b.id} month={month} budget={b} categories={categories} /></details><PlanningToggleForm item={b} kind="budget" /><RemovalLink kind="budget" id={b.id} /></Panel>)}
    </div></div><p className="record-management-link"><RemovalLink kind="budget" /></p></>;
}
