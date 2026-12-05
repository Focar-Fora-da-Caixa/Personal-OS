import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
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
  return <><div className="page-heading"><div><p className="eyebrow">Dinheiro com clareza</p><h1>Suas finanças.</h1><p>Receitas, despesas e saldos em reais, sem misturar transferências com resultado.</p></div><Link className="button primary" href="/finance/entries/new">Novo lançamento</Link></div><FinanceNav />
    {sheet?.sheetId != null && <section className="panel source-finance-shortcut"><div><h2>Sua planilha Google</h2><p className="panel-copy">{sheet.title} · {sheet.sheetTitle}. Visualize os valores da origem; o resumo abaixo usa os lançamentos registrados no app.</p></div><Link className="button primary" href="/finance/sheets/view" prefetch={false}>Visualizar planilha original</Link></section>}
    <form className="finance-month" method="get"><label>Selecionar mês<input type="month" name="month" defaultValue={month} min="1900-01" max="2199-12" required /></label><button className="button quiet">Ver mês</button></form>
    {query.notice === "transfer" && <p className="form-success" role="status">Transferência registrada nas duas contas.</p>}
    <dl className="finance-metrics"><MoneyStat title="Receitas recebidas" value={summary.income} help="Pela data de recebimento" /><MoneyStat title="Despesas pagas" value={summary.expense} help="Pela data de pagamento" /><MoneyStat title="Resultado do mês" value={summary.net} help="Recebido menos pago" /><MoneyStat title="Referência de economia · 20%" value={summary.reference} help="Referência sobre a receita recebida; não é saldo de reserva" /></dl>
    <div className="finance-secondary"><p>Taxa de economia: <strong>{summary.rate ?? "Sem receita no período"}</strong></p><p>Previsto neste mês: <strong>{moneyText(summary.plannedIncome)}</strong> a receber · <strong>{moneyText(summary.plannedExpense)}</strong> a pagar</p></div>
    <section className="panel finance-balances"><div className="panel-heading"><div><h2>Saldos em {summary.asOf.split("-").reverse().join("/")}</h2><p className="panel-copy">Os saldos incluem lançamentos liquidados e transferências até esta data.</p></div><Link className="text-link" href="/finance/accounts">Gerenciar contas</Link></div>
      <dl className="finance-balance-totals"><MoneyStat title="Total nas contas" value={summary.totalBalance} /><MoneyStat title="Reserva nas contas marcadas" value={summary.reserve} /></dl>
      {summary.balances.length ? <ul className="finance-account-balances">{summary.balances.map(a => <li key={a.id}><span>{a.name}{a.isReserve && <small>Reserva</small>}{a.archivedAt && <small>Arquivada · saldo preservado</small>}</span><strong>{moneyText(a.balance)}</strong></li>)}</ul> : <p className="panel-copy">Cadastre sua primeira conta e informe o saldo inicial para começar.</p>}
    </section>
    <section className="panel"><div className="panel-heading"><h2>Lançamentos do mês</h2><Link className="text-link" href="/finance/transfers">Registrar transferência</Link></div><EntryList entries={rows.slice(0, 50)} accounts={options.accounts} categories={options.categories} />
      {(page > 1 || rows.length > 50) && <nav className="finance-pagination" aria-label="Páginas de lançamentos">{page > 1 && <Link className="button quiet" href={`/finance?month=${month}&page=${page - 1}`}>Página anterior</Link>}<span>Página {page}</span>{rows.length > 50 && page < 1000 && <Link className="button quiet" href={`/finance?month=${month}&page=${page + 1}`}>Próxima página</Link>}</nav>}
    </section><p className="finance-scope-note">Primeira entrega: registros manuais em reais. Orçamentos e séries financeiras usam os mesmos lançamentos. A visualização Google Sheets mantém a planilha como fonte independente. Metas configuráveis seguem nos próximos incrementos.</p>
  <p className="record-management-link"><RemovalLink kind="entry" /></p></>;
}
