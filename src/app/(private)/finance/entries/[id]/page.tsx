import { Panel } from "@/components/ui/panel";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { notFound } from "next/navigation";
import { financeContext } from "@/features/finance/context";
import { financeOptions, readEntry } from "@/features/finance/repository";
import { entryKinds, entryStatuses, moneyText } from "@/features/finance/domain";
import { EntryForm, VoidEntryForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinanceEntryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { db, userId, today, timezone } = await financeContext(), { id } = await params;
  const found = await readEntry(db, userId, id); if (!found) notFound();
  const { entry, history } = found, options = await financeOptions(db, userId);
  return <><PageHeader><div><p className="eyebrow">{entryKinds[entry.kind]} · {entryStatuses[entry.status]}</p><h1>{entry.description}</h1><p>{moneyText(entry.amountMinor)} · {options.accounts.find(a => a.id === entry.accountId)?.name}</p></div><ActionLink  href={`/finance?month=${(entry.settledOn ?? entry.occurredOn).slice(0, 7)}`}>Voltar ao mês</ActionLink></PageHeader><FinanceNav />
    {entry.recurrenceRuleId && <ContextHelp label="Como funciona">Este lançamento foi criado por uma série financeira. Editar ou cancelar afeta apenas esta ocorrência. <ActionLink  href="/finance/recurring">Gerenciar série</ActionLink></ContextHelp>}
    {(await searchParams).saved === "1" && <FormMessage tone="success" role="status">Lançamento salvo.</FormMessage>}
    <div className="finance-detail-grid"><Panel>{entry.status !== "void" && !entry.transferId ? <EntryForm key={entry.version} id={entry.id} entry={entry} {...options} today={today} /> : <><h2>{entry.transferId ? "Movimentação entre contas" : "Lançamento cancelado"}</h2><ContextHelp label="Como funciona">{entry.transferId ? "Esta entrada faz parte de uma transferência. Para corrigir valor, contas ou data, cancele a transferência inteira e registre outra." : "Este registro permanece no histórico e não afeta mais os saldos."}</ContextHelp><dl className="finance-entry-facts"><div><dt>Valor</dt><dd>{moneyText(entry.amountMinor)}</dd></div><div><dt>Referência</dt><dd>{entry.occurredOn.split("-").reverse().join("/")}</dd></div><div><dt>Pagamento ou recebimento</dt><dd>{entry.settledOn?.split("-").reverse().join("/") ?? "Não liquidado"}</dd></div></dl></>}{entry.status !== "void" && <VoidEntryForm entry={entry} />}</Panel>
    <Panel><h2>Histórico deste lançamento</h2><ul className="finance-history">{history.map(event => <li key={event.id}><strong>Versão {event.transactionVersion} · {event.kind === "created" ? "Registrado" : event.kind === "void" ? "Cancelado" : "Corrigido"}</strong><time dateTime={event.occurredAt.toISOString()}>{new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: timezone }).format(event.occurredAt)}</time><p>{moneyText(event.snapshot.amountMinor)} · {entryKinds[event.snapshot.kind]} · {entryStatuses[event.snapshot.status as keyof typeof entryStatuses]}</p><p>{event.snapshot.description}</p><p>{options.accounts.find(a => a.id === event.snapshot.accountId)?.name}{event.snapshot.categoryId ? ` · ${options.categories.find(c => c.id === event.snapshot.categoryId)?.name ?? "Categoria"}` : ""} · {event.snapshot.settledOn ?? event.snapshot.occurredOn}</p>{event.snapshot.notes && <p>{event.snapshot.notes}</p>}</li>)}</ul></Panel></div>
  <p className="record-management-link"><RemovalLink kind="entry" id={id} /></p></>;
}
