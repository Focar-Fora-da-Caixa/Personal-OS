"use client";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useState } from "react";
import type { financeAccounts, financeCategories, financeTransactions } from "@/lib/db/schema";
import { accountKinds, moneyField } from "../domain";
import { archiveAccountAction, archiveCategoryAction, createTransferAction, saveAccountAction, saveCategoryAction, saveEntryAction, voidEntryAction } from "../actions";
import { initialState, type ActionState } from "@/features/daily/domain";
type Account = typeof financeAccounts.$inferSelect;
type Category = typeof financeCategories.$inferSelect;
type Entry = typeof financeTransactions.$inferSelect;
function Feedback({ state }: { state: ActionState }) { return state.message ? <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p> : null; }
export function AccountForm({ id, account, today }: { id: string; account?: Account; today: string }) {
  const [name, setName] = useState(account?.name ?? ""), [kind, setKind] = useState(account?.kind ?? "checking"), [balance, setBalance] = useState(moneyField(account?.openingBalanceMinor ?? "0")), [date, setDate] = useState(account?.openingDate ?? today), [reserve, setReserve] = useState(account?.isReserve ?? false);
  const [state, action, pending] = useActionState(async (previous: ActionState, data: FormData) => {
    const result = await saveAccountAction(previous, data);
    if (result.status === "success" && !account) { setName(""); setKind("checking"); setBalance("0,00"); setDate(today); setReserve(false); }
    return result;
  }, initialState);
  return <form action={action} className="entry-form finance-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={account?.version ?? 0} />
    <label>Nome da conta<input name="name" value={name} onChange={e => setName(e.target.value)} maxLength={120} required /></label>
    <label>Tipo de conta<select name="kind" value={kind} onChange={e => setKind(e.target.value as Account["kind"])}>{Object.entries(accountKinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    <div className="field-pair"><label>Saldo inicial em reais<input name="openingBalanceMinor" inputMode="decimal" value={balance} onChange={e => setBalance(e.target.value)} maxLength={24} required /></label><label>Data do saldo inicial<input name="openingDate" type="date" value={date} onChange={e => setDate(e.target.value)} max={today} min="1900-01-01" required /></label></div>
    <label className="check-option"><input type="checkbox" checked={reserve} onChange={e => setReserve(e.target.checked)} />Esta conta faz parte da minha reserva</label><input type="hidden" name="isReserve" value={reserve ? "yes" : "no"} />
    <ContextHelp label="Saldo inicial">Valores em reais, como 1.250,50. O saldo inicial pode ser negativo. Depois do primeiro lançamento, o saldo e a data iniciais ficam preservados.</ContextHelp>
    <button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar conta"}</button><Feedback state={state} /></form>;
}
export function CategoryForm({ id, category }: { id: string; category?: Category }) {
  const [name, setName] = useState(category?.name ?? ""), [kind, setKind] = useState(category?.kind ?? "expense");
  const [state, action, pending] = useActionState(async (previous: ActionState, data: FormData) => {
    const result = await saveCategoryAction(previous, data);
    if (result.status === "success" && !category) { setName(""); setKind("expense"); }
    return result;
  }, initialState);
  return <form action={action} className="entry-form finance-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={category?.version ?? 0} /><label>Nome da categoria<input name="name" value={name} onChange={e => setName(e.target.value)} maxLength={120} required /></label><label>Tipo da categoria<select name="kind" value={kind} onChange={e => setKind(e.target.value as Category["kind"])}><option value="income">Receita</option><option value="expense">Despesa</option></select></label><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar categoria"}</button><Feedback state={state} /></form>;
}
export function ArchiveFinanceForm({ item, kind }: { item: { id: string; version: number; archivedAt: Date | null }; kind: "account" | "category" }) {
  const [state, action, pending] = useActionState(kind === "account" ? archiveAccountAction : archiveCategoryAction, initialState);
  return <form action={action} className="finance-archive"><input type="hidden" name="id" value={item.id} /><input type="hidden" name="expectedVersion" value={item.version} /><input type="hidden" name="operation" value={item.archivedAt ? "restore" : "archive"} /><button className="button quiet" disabled={pending}>{item.archivedAt ? "Restaurar" : "Arquivar"}</button><Feedback state={state} /></form>;
}
export function EntryForm({ id, entry, accounts, categories, today }: { id: string; entry?: Entry; accounts: Account[]; categories: Category[]; today: string }) {
  const [state, action, pending] = useActionState(saveEntryAction, initialState);
  const [kind, setKind] = useState(entry?.kind === "income" ? "income" : "expense"), [status, setStatus] = useState(entry?.status === "planned" ? "planned" : "settled");
  const [description, setDescription] = useState(entry?.description ?? ""), [amount, setAmount] = useState(entry ? moneyField(entry.amountMinor) : ""), [account, setAccount] = useState(entry?.accountId ?? ""), [category, setCategory] = useState(entry?.categoryId ?? ""), [date, setDate] = useState(entry?.occurredOn ?? today), [settled, setSettled] = useState(entry?.settledOn ?? today), [notes, setNotes] = useState(entry?.notes ?? "");
  return <form action={action} className="entry-form finance-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={entry?.version ?? 0} />
    <div className="field-pair"><label>Tipo do lançamento<select name="kind" value={kind} onChange={e => { setKind(e.target.value); setCategory(""); }}><option value="expense">Despesa</option><option value="income">Receita</option></select></label><label>Situação<select name="status" value={status} onChange={e => setStatus(e.target.value)}><option value="settled">Recebido ou pago</option><option value="planned">Previsto</option></select></label></div>
    <label>Descrição do lançamento<input name="description" value={description} onChange={e => setDescription(e.target.value)} maxLength={240} required /></label><div className="field-pair"><label>Valor em reais<input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0,00" maxLength={24} required /></label><label>Conta<select name="accountId" value={account} onChange={e => setAccount(e.target.value)} required><option value="">Escolher conta</option>{accounts.filter(a => !a.archivedAt || a.id === entry?.accountId).map(a => <option key={a.id} value={a.id}>{a.name}{a.archivedAt ? " (arquivada)" : ""}</option>)}</select></label></div>
    <label>Categoria<select name="categoryId" value={category} onChange={e => setCategory(e.target.value)} required><option value="">Escolher categoria</option>{categories.filter(c => c.kind === kind && (!c.archivedAt || c.id === entry?.categoryId)).map(c => <option key={c.id} value={c.id}>{c.name}{c.archivedAt ? " (arquivada)" : ""}</option>)}</select></label>
    <div className="field-pair"><label>Data prevista ou de referência<input name="occurredOn" type="date" value={date} onChange={e => setDate(e.target.value)} min="1900-01-01" max="2199-12-31" required /></label>{status === "settled" ? <label>Data do pagamento ou recebimento<input name="settledOn" type="date" value={settled} onChange={e => setSettled(e.target.value)} min="1900-01-01" max={today} required /></label> : <input type="hidden" name="settledOn" value="" />}</div>
    <label>Notas<textarea name="notes" value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={10000} /></label><ContextHelp label="Como funciona">Valores em reais, como 1.250,50. O resumo mensal considera a data do pagamento ou recebimento. Valores previstos ficam separados.</ContextHelp><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar lançamento"}</button><Feedback state={state} /></form>;
}
export function TransferForm({ id, accounts, today }: { id: string; accounts: Account[]; today: string }) {
  const [state, action, pending] = useActionState(createTransferAction, initialState), [from, setFrom] = useState(""), [to, setTo] = useState(""), [amount, setAmount] = useState(""), [date, setDate] = useState(today), [description, setDescription] = useState("");
  return <form action={action} className="entry-form finance-form"><input type="hidden" name="id" value={id} /><label>Descrição da transferência<input name="description" value={description} onChange={e => setDescription(e.target.value)} maxLength={240} required /></label><div className="field-pair"><label>Conta de origem<select name="fromAccountId" value={from} onChange={e => setFrom(e.target.value)} required><option value="">Escolher origem</option>{accounts.filter(a => !a.archivedAt).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label>Conta de destino<select name="toAccountId" value={to} onChange={e => setTo(e.target.value)} required><option value="">Escolher destino</option>{accounts.filter(a => !a.archivedAt && a.id !== from).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div><div className="field-pair"><label>Valor da transferência em reais<input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} required /></label><label>Data da transferência<input name="occurredOn" type="date" value={date} onChange={e => setDate(e.target.value)} min="1900-01-01" max={today} required /></label></div><ContextHelp label="Como funciona">Registre a movimentação na data em que aconteceu. A saída e a entrada são salvas juntas, sem entrar nas receitas ou despesas do mês.</ContextHelp><button className="button primary" disabled={pending}>{pending ? "Registrando…" : "Registrar transferência"}</button><Feedback state={state} /></form>;
}
export function VoidEntryForm({ entry }: { entry: Entry }) {
  const [state, action, pending] = useActionState(voidEntryAction, initialState);
  return <form action={action} className="finance-void" onSubmit={e => { if (!window.confirm(entry.transferId ? "Cancelar esta transferência nas duas contas? Os dois saldos serão recalculados e o histórico será preservado." : "Cancelar este lançamento? Ele deixará de afetar os saldos e permanecerá no histórico.")) e.preventDefault(); }}><input type="hidden" name="id" value={entry.id} /><input type="hidden" name="expectedVersion" value={entry.version} /><button className="button quiet" disabled={pending}>{entry.transferId ? "Cancelar transferência nas duas contas" : "Cancelar lançamento"}</button><Feedback state={state} /></form>;
}
