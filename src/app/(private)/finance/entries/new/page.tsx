import { randomUUID } from "node:crypto";
import Link from "next/link";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { EntryForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function NewFinanceEntryPage() {
  const { db, userId, today } = await financeContext(), options = await financeOptions(db, userId);
  return <><div className="page-heading"><div><p className="eyebrow">Registro manual</p><h1>Novo lançamento.</h1><p>Separe o que está previsto do que já foi recebido ou pago.</p></div></div><FinanceNav />{options.accounts.some(a => !a.archivedAt) ? <section className="panel finance-editor-panel"><EntryForm id={randomUUID()} {...options} today={today} /></section> : <section className="panel"><h2>Comece pela sua conta.</h2><p className="panel-copy">Informe onde o dinheiro está e qual era o saldo inicial.</p><Link className="button primary" href="/finance/accounts">Cadastrar conta</Link></section>}</>;
}
