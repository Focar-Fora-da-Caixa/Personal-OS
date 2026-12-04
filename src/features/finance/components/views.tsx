import Link from "next/link";
import { moneyText, entryKinds, entryStatuses } from "../domain";
import type { financeAccounts, financeCategories, financeTransactions } from "@/lib/db/schema";
export function FinanceNav() { return <nav className="finance-nav" aria-label="Seções de finanças"><Link href="/finance">Resumo e lançamentos</Link><Link href="/finance/accounts">Contas</Link><Link href="/finance/categories">Categorias</Link></nav>; }
export function MoneyStat({ title, value, help }: { title: string; value: string; help?: string }) { return <div><dt>{title}</dt><dd>{moneyText(value)}</dd>{help && <p>{help}</p>}</div>; }
export function EntryList({ entries, accounts, categories }: { entries: typeof financeTransactions.$inferSelect[]; accounts: typeof financeAccounts.$inferSelect[]; categories: typeof financeCategories.$inferSelect[] }) {
  if (!entries.length) return <p className="panel-copy">Nenhum lançamento neste mês. Registre uma receita, despesa ou transferência para começar.</p>;
  return <ul className="finance-entries">{entries.map(e => <li key={e.id} className={e.status === "void" ? "is-void" : ""}><div><div className="finance-entry-meta"><span>{(e.settledOn ?? e.occurredOn).split("-").reverse().join("/")}</span><span>{entryKinds[e.kind]} · {entryStatuses[e.status]}</span></div><h3><Link href={`/finance/entries/${e.id}`}>{e.description}</Link></h3><p>{accounts.find(a => a.id === e.accountId)?.name ?? "Conta"}{e.categoryId ? ` · ${categories.find(c => c.id === e.categoryId)?.name ?? "Categoria"}` : ""}</p></div><div className="finance-entry-value"><strong>{e.kind === "expense" || e.kind === "transfer_out" ? "− " : "+ "}{moneyText(e.amountMinor)}</strong><Link className="text-link" href={`/finance/entries/${e.id}`}>Ver lançamento</Link></div></li>)}</ul>;
}
