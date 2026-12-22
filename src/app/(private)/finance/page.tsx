import { FormMessage } from "@/components/ui/form-message";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input } from "@/components/ui/form-controls";
import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { z } from "zod";
import type { Metadata } from "next";
import { getBinding } from "@/features/sheets/service";
import { financeContext } from "@/features/finance/context";
import { financeOptions, financeSummary, listEntries } from "@/features/finance/repository";
import { monthInput, moneyText } from "@/features/finance/domain";
import { EntryList, FinanceNav, MoneyStat } from "@/features/finance/components/views";
export const metadata: Metadata = { title: "Finanças" };
export default async function FinancePage({ searchParams }: { searchParams: Promise<{ month?: string; page?: string; notice?: string }> }) {
  const { db, userId, today } = await financeContext(), query = await searchParams;
  const month = monthInput.safeParse(query.month).data ?? today.slice(0, 7), page = z.coerce.number().int().min(1).max(1000).safeParse(query.page ?? 1).data ?? 1;
  const [summary, options, rows, sheet] = await Promise.all([financeSummary(db, userId, month, today), financeOptions(db, userId), listEntries(db, userId, month, page), getBinding(db,userId)]);
  return <><PageHeader><div><h1>Finanças</h1></div><ActionLink indicator={false}  variant="primary" href="/finance/entries/new">Novo lançamento</ActionLink></PageHeader><FinanceNav />
    {sheet?.sheetId != null && <Panel className="source-finance-shortcut"><div><div className="heading-with-help"><h2>Sua planilha Google</h2><ContextHelp label="Planilha e lançamentos"><span className="help-paragraph">A planilha mostra os dados do Google. Os saldos abaixo usam os lançamentos do app.</span><span className="help-paragraph">{sheet.title} · {sheet.sheetTitle}</span></ContextHelp></div></div><ActionLink indicator={false}  variant="primary" href="/finance/sheets/view" prefetch={false}>Visualizar planilha original</ActionLink></Panel>}
    <form className="finance-month" method="get"><Field>Selecionar mês<Input type="month" name="month" defaultValue={month} min="1900-01" max="2199-12" required /></Field><ActionButton type="submit">Ver mês</ActionButton></form>
    {query.notice === "transfer" && <FormMessage tone="success" role="status">Transferência registrada nas duas contas.</FormMessage>}
    <dl className="finance-metrics"><MoneyStat title="Receitas recebidas" value={summary.income} help="Pela data de recebimento" /><MoneyStat title="Despesas pagas" value={summary.expense} help="Pela data de pagamento" /><MoneyStat title="Resultado do mês" value={summary.net} help="Recebido menos pago" /><MoneyStat title="Referência de economia · 20%" value={summary.reference} help="Referência sobre a receita recebida; não é saldo de reserva" /></dl>
    <div className="finance-secondary"><p>Taxa de economia: <strong>{summary.rate ?? "Sem receita no período"}</strong></p><p>Previsto neste mês: <strong>{moneyText(summary.plannedIncome)}</strong> a receber · <strong>{moneyText(summary.plannedExpense)}</strong> a pagar</p></div>
    <Panel className="finance-balances"><PanelHeader><div><div className="heading-with-help"><h2>Saldos em {summary.asOf.split("-").reverse().join("/")}</h2><ContextHelp label="Como funciona">Os saldos incluem lançamentos liquidados e transferências até esta data.</ContextHelp></div></div><ActionLink  href="/finance/accounts">Gerenciar contas</ActionLink></PanelHeader>
      <dl className="finance-balance-totals"><MoneyStat title="Total nas contas" value={summary.totalBalance} /><MoneyStat title="Reserva nas contas marcadas" value={summary.reserve} /></dl>
      {summary.balances.length ? <ul className="finance-account-balances">{summary.balances.map(a => <li key={a.id}><span>{a.name}{a.isReserve && <small>Reserva</small>}{a.archivedAt && <small>Arquivada · saldo preservado</small>}</span><strong>{moneyText(a.balance)}</strong></li>)}</ul> : <p className="panel-copy">Cadastre sua primeira conta e informe o saldo inicial para começar.</p>}
    </Panel>
    <Panel><PanelHeader><h2>Lançamentos do mês</h2><ActionLink  href="/finance/transfers">Registrar transferência</ActionLink></PanelHeader><EntryList entries={rows.slice(0, 50)} accounts={options.accounts} categories={options.categories} />
      {(page > 1 || rows.length > 50) && <nav className="finance-pagination" aria-label="Páginas de lançamentos">{page > 1 && <ActionLink indicator={false}  href={`/finance?month=${month}&page=${page - 1}`}>Página anterior</ActionLink>}<span>Página {page}</span>{rows.length > 50 && page < 1000 && <ActionLink indicator={false}  href={`/finance?month=${month}&page=${page + 1}`}>Próxima página</ActionLink>}</nav>}
    </Panel>
  <p className="record-management-link"><RemovalLink kind="entry" /></p></>;
}
