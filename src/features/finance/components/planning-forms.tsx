"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Select, Input, Textarea } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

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
function Feedback({ state }: { state: ActionState }) { return state.message ? <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage> : null; }
export function BudgetForm({ id, month, categories, budget }: { id: string; month: string; categories: Category[]; budget?: Budget }) {
  const [amount, setAmount] = useState(budget ? moneyField(budget.amountMinor) : ""), [category, setCategory] = useState(budget?.categoryId ?? "");
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => { const result = await saveBudgetAction(previous, form); if (result.status === "success" && !budget) { setAmount(""); setCategory(""); } return result; }, initialState);
  return <Form action={action} className="finance-form"><input name="id" type="hidden" value={id} /><input name="expectedVersion" type="hidden" value={budget?.version ?? 0} /><input name="month" type="hidden" value={month} />
    {budget ? <input name="categoryId" type="hidden" value={budget.categoryId} /> : <Field>Categoria do orçamento<Select name="categoryId" value={category} onChange={e => setCategory(e.target.value)} required><option value="">Escolher despesa</option>{categories.filter(c => c.kind === "expense" && !c.archivedAt).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
    <Field>Limite mensal em reais<Input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} placeholder="500,00" required /></Field><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar orçamento"}</ActionButton><Feedback state={state} /></Form>;
}
export function PlanningToggleForm({ item, kind }: { item: { id: string; version: number; active: boolean }; kind: "budget" | "rule" }) {
  const [state, action, pending] = useActionState(kind === "budget" ? toggleBudgetAction : toggleFinancialRuleAction, initialState);
  const label = kind === "budget" ? item.active ? "Retirar orçamento" : "Reativar orçamento" : item.active ? "Pausar série" : "Reativar série";
  return <form action={action} className="finance-archive"><input type="hidden" name="id" value={item.id} /><input type="hidden" name="expectedVersion" value={item.version} /><input type="hidden" name="active" value={item.active ? "no" : "yes"} /><ActionButton type="submit" disabled={pending}>{label}</ActionButton><Feedback state={state} /></form>;
}
export function FinancialRuleForm({ id, rule, today, accounts, categories }: { id: string; rule?: Rule; today: string; accounts: Account[]; categories: Category[] }) {
  const [kind, setKind] = useState(rule?.kind ?? "expense"), [description, setDescription] = useState(rule?.description ?? ""), [account, setAccount] = useState(rule?.accountId ?? ""), [category, setCategory] = useState(rule?.categoryId ?? ""), [amount, setAmount] = useState(rule ? moneyField(rule.amountMinor) : ""), [frequency, setFrequency] = useState(rule?.frequency ?? "monthly"), [interval, setInterval] = useState(String(rule?.interval ?? 1)), [monthDay, setMonthDay] = useState(String(rule?.monthDay ?? Number(today.slice(-2)))), [start, setStart] = useState(rule?.startsOn ?? today), [end, setEnd] = useState(rule?.endsOn ?? ""), [notes, setNotes] = useState(rule?.notes ?? "");
  const [weekdays, setWeekdays] = useState(rule?.weekdays ?? [new Date(`${today}T12:00:00Z`).getUTCDay()]);
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => { const result = await saveFinancialRuleAction(previous, form); if (result.status === "success" && !rule) { setDescription(""); setAmount(""); setNotes(""); } return result; }, initialState);
  return <Form action={action} className="finance-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={rule?.version ?? 0} />
    <Field>Descrição da série<Input name="description" value={description} onChange={e => setDescription(e.target.value)} maxLength={240} required /></Field><div className="field-pair"><Field>Tipo da série<Select name="kind" value={kind} onChange={e => { setKind(e.target.value as Rule["kind"]); setCategory(""); }}><option value="expense">Despesa prevista</option><option value="income">Receita prevista</option></Select></Field><Field>Valor por ocorrência em reais<Input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} required /></Field></div>
    <div className="field-pair"><Field>Conta da série<Select name="accountId" value={account} onChange={e => setAccount(e.target.value)} required><option value="">Escolher conta</option>{accounts.filter(a => !a.archivedAt || a.id === rule?.accountId).map(a => <option key={a.id} value={a.id}>{a.name}{a.archivedAt ? " (arquivada)" : ""}</option>)}</Select></Field><Field>Categoria da série<Select name="categoryId" value={category} onChange={e => setCategory(e.target.value)} required><option value="">Escolher categoria</option>{categories.filter(c => c.kind === kind && (!c.archivedAt || c.id === rule?.categoryId)).map(c => <option key={c.id} value={c.id}>{c.name}{c.archivedAt ? " (arquivada)" : ""}</option>)}</Select></Field></div>
    <div className="field-pair"><Field>Frequência financeira<Select name="frequency" value={frequency} onChange={e => setFrequency(e.target.value as Rule["frequency"])}><option value="monthly">Mensal</option><option value="weekdays">Dias da semana</option><option value="daily">Diária</option></Select></Field><Field>Intervalo da série<Input name="interval" type="number" min="1" max="365" value={interval} onChange={e => setInterval(e.target.value)} required /></Field></div>
    <ContextHelp label="Intervalo da série">O intervalo conta {frequency === "monthly" ? "meses. Para uma cobrança anual, use 12" : frequency === "weekdays" ? "semanas" : "dias"}.</ContextHelp>
    {frequency === "monthly" ? <Field>Dia do mês<Input name="monthDay" type="number" min="1" max="31" value={monthDay} onChange={e => setMonthDay(e.target.value)} required /></Field> : <input name="monthDay" type="hidden" value={monthDay} />}
    {frequency === "weekdays" && <WeekdayChoices selected={weekdays} onChange={setWeekdays} />}
    <div className="field-pair"><Field>Início da série<Input name="startsOn" type="date" min={rule ? undefined : today} max="2199-12-31" value={start} onChange={e => setStart(e.target.value)} readOnly={Boolean(rule)} required /></Field><Field>Fim da série (opcional)<Input name="endsOn" type="date" min={start} max="2199-12-31" value={end} onChange={e => setEnd(e.target.value)} /></Field></div>
    <Field>Notas da série<Textarea name="notes" value={notes} onChange={e => setNotes(e.target.value)} rows={3} maxLength={10000} /></Field>
    <ContextHelp label="Como funciona">A série prepara os próximos 30 dias. Confirme os pagamentos nos lançamentos. Datas que não existem no mês são puladas.</ContextHelp>
    {rule && <ContextHelp label="Como funciona">Alterações valem para ocorrências ainda não geradas, a partir de {rule.nextGenerationOn.split("-").reverse().join("/")}. Corrija lançamentos já criados na lista financeira.</ContextHelp>}
    <ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar série financeira"}</ActionButton><Feedback state={state} /></Form>;
}
