"use client";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useState } from "react";
import type { financeAccounts, financeBudgets, financeCategories, financeRecurrenceRules } from "@/lib/db/schema";
import { initialState, type ActionState } from "@/features/daily/domain";
import { WeekdayChoices } from "@/components/forms/weekday-choices";
import { moneyField } from "../domain";
import { saveBudgetAction, toggleBudgetAction, saveFinancialRuleAction, toggleFinancialRuleAction } from "../actions";
type Category = typeof financeCategories.$inferSelect;
type Account = typeof financeAccounts.$inferSelect;
type Budget = typeof financeBudgets.$inferSelect;
type Rule = typeof financeRecurrenceRules.$inferSelect;
function Feedback({ state }: { state: ActionState }) { return state.message ? <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p> : null; }
export function BudgetForm({ id, month, categories, budget }: { id: string; month: string; categories: Category[]; budget?: Budget }) {
  const [amount, setAmount] = useState(budget ? moneyField(budget.amountMinor) : ""), [category, setCategory] = useState(budget?.categoryId ?? "");
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => { const result = await saveBudgetAction(previous, form); if (result.status === "success" && !budget) { setAmount(""); setCategory(""); } return result; }, initialState);
  return <form action={action} className="entry-form finance-form"><input name="id" type="hidden" value={id} /><input name="expectedVersion" type="hidden" value={budget?.version ?? 0} /><input name="month" type="hidden" value={month} />
    {budget ? <input name="categoryId" type="hidden" value={budget.categoryId} /> : <label>Categoria do orçamento<select name="categoryId" value={category} onChange={e => setCategory(e.target.value)} required><option value="">Escolher despesa</option>{categories.filter(c => c.kind === "expense" && !c.archivedAt).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    <label>Limite mensal em reais<input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} placeholder="500,00" required /></label><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar orçamento"}</button><Feedback state={state} /></form>;
}
export function PlanningToggleForm({ item, kind }: { item: { id: string; version: number; active: boolean }; kind: "budget" | "rule" }) {
  const [state, action, pending] = useActionState(kind === "budget" ? toggleBudgetAction : toggleFinancialRuleAction, initialState);
  const label = kind === "budget" ? item.active ? "Retirar orçamento" : "Reativar orçamento" : item.active ? "Pausar série" : "Reativar série";
  return <form action={action} className="finance-archive"><input type="hidden" name="id" value={item.id} /><input type="hidden" name="expectedVersion" value={item.version} /><input type="hidden" name="active" value={item.active ? "no" : "yes"} /><button className="button quiet" disabled={pending}>{label}</button><Feedback state={state} /></form>;
}
export function FinancialRuleForm({ id, rule, today, accounts, categories }: { id: string; rule?: Rule; today: string; accounts: Account[]; categories: Category[] }) {
  const [kind, setKind] = useState(rule?.kind ?? "expense"), [description, setDescription] = useState(rule?.description ?? ""), [account, setAccount] = useState(rule?.accountId ?? ""), [category, setCategory] = useState(rule?.categoryId ?? ""), [amount, setAmount] = useState(rule ? moneyField(rule.amountMinor) : ""), [frequency, setFrequency] = useState(rule?.frequency ?? "monthly"), [interval, setInterval] = useState(String(rule?.interval ?? 1)), [monthDay, setMonthDay] = useState(String(rule?.monthDay ?? Number(today.slice(-2)))), [start, setStart] = useState(rule?.startsOn ?? today), [end, setEnd] = useState(rule?.endsOn ?? ""), [notes, setNotes] = useState(rule?.notes ?? "");
  const [weekdays, setWeekdays] = useState(rule?.weekdays ?? [new Date(`${today}T12:00:00Z`).getUTCDay()]);
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => { const result = await saveFinancialRuleAction(previous, form); if (result.status === "success" && !rule) { setDescription(""); setAmount(""); setNotes(""); } return result; }, initialState);
  return <form action={action} className="entry-form finance-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={rule?.version ?? 0} />
    <label>Descrição da série<input name="description" value={description} onChange={e => setDescription(e.target.value)} maxLength={240} required /></label><div className="field-pair"><label>Tipo da série<select name="kind" value={kind} onChange={e => { setKind(e.target.value as Rule["kind"]); setCategory(""); }}><option value="expense">Despesa prevista</option><option value="income">Receita prevista</option></select></label><label>Valor por ocorrência em reais<input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} required /></label></div>
    <div className="field-pair"><label>Conta da série<select name="accountId" value={account} onChange={e => setAccount(e.target.value)} required><option value="">Escolher conta</option>{accounts.filter(a => !a.archivedAt || a.id === rule?.accountId).map(a => <option key={a.id} value={a.id}>{a.name}{a.archivedAt ? " (arquivada)" : ""}</option>)}</select></label><label>Categoria da série<select name="categoryId" value={category} onChange={e => setCategory(e.target.value)} required><option value="">Escolher categoria</option>{categories.filter(c => c.kind === kind && (!c.archivedAt || c.id === rule?.categoryId)).map(c => <option key={c.id} value={c.id}>{c.name}{c.archivedAt ? " (arquivada)" : ""}</option>)}</select></label></div>
    <div className="field-pair"><label>Frequência financeira<select name="frequency" value={frequency} onChange={e => setFrequency(e.target.value as Rule["frequency"])}><option value="monthly">Mensal</option><option value="weekdays">Dias da semana</option><option value="daily">Diária</option></select></label><label>Intervalo da série<input name="interval" type="number" min="1" max="365" value={interval} onChange={e => setInterval(e.target.value)} required /></label></div>
    <ContextHelp label="Intervalo da série">O intervalo conta {frequency === "monthly" ? "meses. Para uma cobrança anual, use 12" : frequency === "weekdays" ? "semanas" : "dias"}.</ContextHelp>
    {frequency === "monthly" ? <label>Dia do mês<input name="monthDay" type="number" min="1" max="31" value={monthDay} onChange={e => setMonthDay(e.target.value)} required /></label> : <input name="monthDay" type="hidden" value={monthDay} />}
    {frequency === "weekdays" && <WeekdayChoices selected={weekdays} onChange={setWeekdays} />}
    <div className="field-pair"><label>Início da série<input name="startsOn" type="date" min={rule ? undefined : today} max="2199-12-31" value={start} onChange={e => setStart(e.target.value)} readOnly={Boolean(rule)} required /></label><label>Fim da série (opcional)<input name="endsOn" type="date" min={start} max="2199-12-31" value={end} onChange={e => setEnd(e.target.value)} /></label></div>
    <label>Notas da série<textarea name="notes" value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={10000} /></label>
    <ContextHelp label="Como funciona">A série prepara os próximos 30 dias. Confirme os pagamentos nos lançamentos. Datas que não existem no mês são puladas.</ContextHelp>
    {rule && <ContextHelp label="Como funciona">Alterações valem para ocorrências ainda não geradas, a partir de {rule.nextGenerationOn.split("-").reverse().join("/")}. Corrija lançamentos já criados na lista financeira.</ContextHelp>}
    <button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar série financeira"}</button><Feedback state={state} /></form>;
}
