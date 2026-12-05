import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import { financeContext } from "@/features/finance/context";
import { financeOptions, financeSummary } from "@/features/finance/repository";
import { accountKinds, moneyText } from "@/features/finance/domain";
import { AccountForm, ArchiveFinanceForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinanceAccountsPage() {
  const { db, userId, today } = await financeContext();
  const [options, summary] = await Promise.all([financeOptions(db, userId), financeSummary(db, userId, today.slice(0, 7), today)]);
  return <><div className="page-heading"><div><p className="eyebrow">Onde seu dinheiro está</p><h1>Suas contas.</h1><p>Cadastre contas reais e marque quais fazem parte da reserva.</p></div></div><FinanceNav /><div className="finance-manage-grid"><section className="panel"><h2>Nova conta</h2><AccountForm id={randomUUID()} today={today} /></section><div className="stack">{options.accounts.length ? options.accounts.map(a => <section key={a.id} className="panel finance-managed-item"><div className="panel-heading"><div><h2>{a.name}</h2><p className="panel-copy">{accountKinds[a.kind]} · {a.isReserve ? "Reserva" : "Uso geral"}{a.archivedAt ? " · Arquivada" : ""}</p></div><strong>{moneyText(summary.balances.find(b => b.id === a.id)?.balance ?? a.openingBalanceMinor)}</strong></div>{!a.archivedAt && <details><summary>Editar conta</summary><AccountForm key={a.version} id={a.id} account={a} today={today} /></details>}<ArchiveFinanceForm item={a} kind="account" /><RemovalLink kind="account" id={a.id} /></section>) : <section className="panel"><p className="panel-copy">Você ainda não tem contas cadastradas. Crie a primeira para registrar seus lançamentos.</p></section>}</div></div><p className="record-management-link"><RemovalLink kind="account" /></p></>;
}
