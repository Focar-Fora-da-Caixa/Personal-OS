import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { randomUUID } from "node:crypto";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { EntryForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function NewFinanceEntryPage() {
  const { db, userId, today } = await financeContext(), options = await financeOptions(db, userId);
  return <><PageHeader><div><h1>Novo lançamento.</h1></div></PageHeader><FinanceNav />{options.accounts.some(a => !a.archivedAt) ? <Panel className="finance-editor-panel"><EntryForm id={randomUUID()} {...options} today={today} /></Panel> : <Panel><div className="heading-with-help"><h2>Cadastre uma conta</h2><ContextHelp label="Comece pela sua conta">Informe onde o dinheiro está e qual era o saldo inicial.</ContextHelp></div><ActionLink indicator={false}  variant="primary" href="/finance/accounts">Cadastrar conta</ActionLink></Panel>}</>;
}
