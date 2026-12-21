import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { EntryForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function NewFinanceEntryPage() {
  const { db, userId, today } = await financeContext(), options = await financeOptions(db, userId);
  return <><PageHeader><div><h1>Novo lançamento.</h1></div></PageHeader><FinanceNav />{options.accounts.some(a => !a.archivedAt) ? <section className="panel finance-editor-panel"><EntryForm id={randomUUID()} {...options} today={today} /></section> : <section className="panel"><div className="heading-with-help"><h2>Cadastre uma conta</h2><ContextHelp label="Comece pela sua conta">Informe onde o dinheiro está e qual era o saldo inicial.</ContextHelp></div><Link className="button primary" href="/finance/accounts">Cadastrar conta</Link></section>}</>;
}
