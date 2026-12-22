"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Select, Checkbox } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useState } from "react";
import { initialState, type ActionState } from "@/features/daily/domain";
import { moneyField } from "../domain";
import { createPlanLineAction, savePlanValueAction, previewPlanImportAction, applyPlanImportAction, editPlanLineAction, removeEmptyLineAction } from "./actions";
import type { financePlanValues, financePlanLines } from "@/lib/db/schema";
function Feedback({ state }: { state: ActionState }) { return state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>; }
export function NewPlanLineForm({ id, line }: { id: string; line?: typeof financePlanLines.$inferSelect }) {
  const [name, setName] = useState(line?.name ?? ""), [group, setGroup] = useState(line?.groupName ?? ""), [kind, setKind] = useState(line?.kind ?? "expense");
  const [state, action, pending] = useActionState(async (old: ActionState, form: FormData) => { const result = await (line ? editPlanLineAction : createPlanLineAction)(old, form); if (result.status === "success" && !line) setName(""); return result; }, initialState);
  return <Form action={action} className="finance-form"><input name="id" type="hidden" value={id} />{line && <><input name="previousName" type="hidden" value={line.name} /><input name="previousGroupName" type="hidden" value={line.groupName} /></>}<Field>Nome do item<Input name="name" value={name} onChange={e => setName(e.target.value)} maxLength={120} required /></Field><div className="field-pair"><Field>Grupo (opcional)<Input name="groupName" value={group} onChange={e => setGroup(e.target.value)} maxLength={120} /></Field>{line ? <input name="kind" type="hidden" value={line.kind} /> : <Field>Tipo do item<Select name="kind" value={kind} onChange={e => setKind(e.target.value as "income" | "expense")}><option value="expense">Despesa</option><option value="income">Receita</option></Select></Field>}</div><ActionButton variant="primary" type="submit" disabled={pending}>{line ? "Salvar item" : "Criar item"}</ActionButton><Feedback state={state} /></Form>;
}
export function PlanValueForm({ lineId, month, value }: { lineId: string; month: string; value?: typeof financePlanValues.$inferSelect }) {
  const [amount, setAmount] = useState(value?.amountMinor == null ? "" : moneyField(value.amountMinor)), [due, setDue] = useState(value?.dueOn ?? ""), [paid, setPaid] = useState(value?.paid ?? false);
  const [state, action, pending] = useActionState(savePlanValueAction, initialState);
  return <Form action={action} className="finance-form"><input name="lineId" type="hidden" value={lineId} /><input name="month" type="hidden" value={month} /><input name="expectedVersion" type="hidden" value={value?.version ?? 0} /><Field>Valor planejado em reais<Input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} placeholder="Sem valor definido" /></Field><Field>Vencimento (opcional)<Input name="dueOn" type="date" min={`${month}-01`} max={`${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()}`} value={due} onChange={e => setDue(e.target.value)} /></Field><Field layout="choice" className="check-choice"><Checkbox checked={paid} onChange={e => setPaid(e.target.checked)} />Indicar como pago no planejamento</Field><input name="paid" type="hidden" value={paid ? "sim" : "nao"} /><ContextHelp label="Como funciona"><span className="help-paragraph">Esta indicação não registra saída de uma conta. O saldo financeiro só muda ao registrar um lançamento liquidado.</span><span className="help-paragraph">Para retirar o valor deste mês, deixe o valor e o vencimento vazios e desmarque pago. O item e os outros meses serão preservados.</span></ContextHelp><ActionButton variant="primary" type="submit" disabled={pending}>Salvar mês</ActionButton><Feedback state={state} /></Form>;
}
export function PlanImportForm() {
  const [state, action, pending] = useActionState(previewPlanImportAction, initialState);
  return <Form action={action} className="finance-form"><Field>Arquivo CSV do planejamento<Input name="file" type="file" accept=".csv,text/csv" required /></Field><ContextHelp label="Como funciona">Use o modelo CSV para importar até 1.100 registros. A importação apresenta uma prévia antes de salvar.</ContextHelp><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Preparando prévia…" : "Conferir antes de importar"}</ActionButton><Feedback state={state} /></Form>;
}
export function ConfirmImportForm({ id, blocked }: { id: string; blocked: boolean }) {
  const [state, action, pending] = useActionState(applyPlanImportAction, initialState);
  return <form action={action}><input name="id" type="hidden" value={id} /><ActionButton variant="primary" type="submit" disabled={blocked || pending}>{pending ? "Importando…" : "Confirmar importação do planejamento"}</ActionButton><Feedback state={state} /></form>;
}

export function RemoveEmptyLineForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(removeEmptyLineAction, initialState);
  return <form action={action} onSubmit={event => { if (!confirm("Remover este item vazio do planejamento?")) event.preventDefault(); }}><input name="id" type="hidden" value={id} /><ActionButton type="submit" disabled={pending}>Remover item vazio</ActionButton><Feedback state={state} /></form>;
}
