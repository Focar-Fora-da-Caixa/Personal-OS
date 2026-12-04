import { randomUUID } from "node:crypto";
import Link from "next/link";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { TransferForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinanceTransfersPage() {
  const { db, userId, today } = await financeContext(), { accounts } = await financeOptions(db, userId);
  return <><div className="page-heading"><div><p className="eyebrow">Entre suas contas</p><h1>Registrar transferência.</h1><p>Movimentar dinheiro entre contas não é uma nova receita ou despesa.</p></div></div><FinanceNav />{accounts.filter(a => !a.archivedAt).length >= 2 ? <section className="panel finance-editor-panel"><TransferForm id={randomUUID()} accounts={accounts} today={today} /></section> : <section className="panel"><h2>Você precisa de duas contas ativas.</h2><p className="panel-copy">Cadastre a conta de origem e a de destino antes de registrar uma transferência.</p><Link className="button primary" href="/finance/accounts">Gerenciar contas</Link></section>}</>;
}
