"use client";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useState } from "react";
import { initialState, type ActionState } from "@/features/daily/domain";
import { moneyField } from "../domain";
import { createPlanLineAction, savePlanValueAction, previewPlanImportAction, applyPlanImportAction, editPlanLineAction, removeEmptyLineAction } from "./actions";
import type { financePlanValues, financePlanLines } from "@/lib/db/schema";
function Feedback({ state }: { state: ActionState }) { return state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>; }
export function NewPlanLineForm({ id, line }: { id: string; line?: typeof financePlanLines.$inferSelect }) {
  const [name, setName] = useState(line?.name ?? ""), [group, setGroup] = useState(line?.groupName ?? ""), [kind, setKind] = useState(line?.kind ?? "expense");
  const [state, action, pending] = useActionState(async (old: ActionState, form: FormData) => { const result = await (line ? editPlanLineAction : createPlanLineAction)(old, form); if (result.status === "success" && !line) setName(""); return result; }, initialState);
  return <form action={action} className="entry-form finance-form"><input name="id" type="hidden" value={id} />{line && <><input name="previousName" type="hidden" value={line.name} /><input name="previousGroupName" type="hidden" value={line.groupName} /></>}<label>Nome do item<input name="name" value={name} onChange={e => setName(e.target.value)} maxLength={120} required /></label><div className="field-pair"><label>Grupo (opcional)<input name="groupName" value={group} onChange={e => setGroup(e.target.value)} maxLength={120} /></label>{line ? <input name="kind" type="hidden" value={line.kind} /> : <label>Tipo do item<select name="kind" value={kind} onChange={e => setKind(e.target.value as "income" | "expense")}><option value="expense">Despesa</option><option value="income">Receita</option></select></label>}</div><button className="button primary" disabled={pending}>{line ? "Salvar item" : "Criar item"}</button><Feedback state={state} /></form>;
}
export function PlanValueForm({ lineId, month, value }: { lineId: string; month: string; value?: typeof financePlanValues.$inferSelect }) {
  const [amount, setAmount] = useState(value?.amountMinor == null ? "" : moneyField(value.amountMinor)), [due, setDue] = useState(value?.dueOn ?? ""), [paid, setPaid] = useState(value?.paid ?? false);
  const [state, action, pending] = useActionState(savePlanValueAction, initialState);
  return <form action={action} className="entry-form finance-form"><input name="lineId" type="hidden" value={lineId} /><input name="month" type="hidden" value={month} /><input name="expectedVersion" type="hidden" value={value?.version ?? 0} /><label>Valor planejado em reais<input name="amountMinor" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} maxLength={24} placeholder="Sem valor definido" /></label><label>Vencimento (opcional)<input name="dueOn" type="date" min={`${month}-01`} max={`${month}-${new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate()}`} value={due} onChange={e => setDue(e.target.value)} /></label><label className="check-choice"><input type="checkbox" checked={paid} onChange={e => setPaid(e.target.checked)} />Indicar como pago no planejamento</label><input name="paid" type="hidden" value={paid ? "sim" : "nao"} /><ContextHelp label="Como funciona"><span className="help-paragraph">Esta indicação não registra saída de uma conta. O saldo financeiro só muda ao registrar um lançamento liquidado.</span><span className="help-paragraph">Para retirar o valor deste mês, deixe o valor e o vencimento vazios e desmarque pago. O item e os outros meses serão preservados.</span></ContextHelp><button className="button primary" disabled={pending}>Salvar mês</button><Feedback state={state} /></form>;
}
export function PlanImportForm() {
  const [state, action, pending] = useActionState(previewPlanImportAction, initialState);
  return <form action={action} className="entry-form finance-form"><label>Arquivo CSV do planejamento<input name="file" type="file" accept=".csv,text/csv" required /></label><ContextHelp label="Como funciona">Use o modelo CSV para importar até 1.100 registros. A importação apresenta uma prévia antes de salvar.</ContextHelp><button className="button primary" disabled={pending}>{pending ? "Preparando prévia…" : "Conferir antes de importar"}</button><Feedback state={state} /></form>;
}
export function ConfirmImportForm({ id, blocked }: { id: string; blocked: boolean }) {
  const [state, action, pending] = useActionState(applyPlanImportAction, initialState);
  return <form action={action}><input name="id" type="hidden" value={id} /><button className="button primary" disabled={blocked || pending}>{pending ? "Importando…" : "Confirmar importação do planejamento"}</button><Feedback state={state} /></form>;
}

export function RemoveEmptyLineForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(removeEmptyLineAction, initialState);
  return <form action={action} onSubmit={event => { if (!confirm("Remover este item vazio do planejamento?")) event.preventDefault(); }}><input name="id" type="hidden" value={id} /><button className="button quiet" disabled={pending}>Remover item vazio</button><Feedback state={state} /></form>;
}
