"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input } from "@/components/ui/form-controls";

import { useVersionedForm } from "@/hooks/use-versioned-form";
import type { GoalMeasurement } from "../goal-measurement";
import { goalProgressAction } from "../actions";
export function GoalProgressForm({goal}:{goal:GoalMeasurement&{id:string;version:number}}) {
  const {draft,setDraft,version,state,action,submit,pending,disabled}=useVersionedForm({manualProgress:goal.manualProgress,currentValue:String(Number(goal.currentValue??0))},goal.version,goalProgressAction,{syncOnVersionChange:true});
  const manual=goal.measurementType==="manual",money=goal.measurementType==="money";
  return <Form action={action} onSubmit={submit} className="goal-progress-form" aria-label="Atualizar progresso"><input type="hidden" name="id" value={goal.id}/><input type="hidden" name="expectedVersion" value={version}/>{manual?<Field>Progresso atual (%)<Input type="number" name="manualProgress" min={0} max={100} required value={draft.manualProgress} onChange={e=>setDraft({...draft,manualProgress:Number(e.target.value)})} disabled={disabled}/></Field>:<Field>{money?"Valor atual (R$)":`Quantidade atual (${goal.measurementUnit})`}<Input name="currentValue" inputMode="decimal" required pattern={money?"[0-9]+([.,][0-9]{1,2})?":"[0-9]+([.,][0-9]{1,6})?"} value={draft.currentValue} onChange={e=>setDraft({...draft,currentValue:e.target.value})} disabled={disabled}/></Field>}<ActionButton variant="primary" type="submit" disabled={disabled}>{pending?"Salvando…":"Registrar progresso"}</ActionButton>{state.message&&<FormMessage role="status" tone={state.status==="error"?"error":"success"}>{state.message}</FormMessage>}</Form>;
}
