import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { randomUUID } from "node:crypto";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { TransferForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinanceTransfersPage() {
  const { db, userId, today } = await financeContext(), { accounts } = await financeOptions(db, userId);
  return <><PageHeader><div><h1>Registrar transferência.</h1></div></PageHeader><FinanceNav />{accounts.filter(a => !a.archivedAt).length >= 2 ? <Panel className="finance-editor-panel"><TransferForm id={randomUUID()} accounts={accounts} today={today} /></Panel> : <Panel><h2>São necessárias duas contas ativas</h2><p className="panel-copy">Cadastre a conta de origem e a de destino antes de registrar uma transferência.</p><ActionLink indicator={false}  variant="primary" href="/finance/accounts">Gerenciar contas</ActionLink></Panel>}</>;
}
