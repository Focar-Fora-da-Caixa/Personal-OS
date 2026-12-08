"use client";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import type { GoalMeasurement } from "../goal-measurement";
import { goalProgressAction } from "../actions";
export function GoalProgressForm({goal}:{goal:GoalMeasurement&{id:string;version:number}}) {
  const {draft,setDraft,version,state,action,submit,pending,disabled}=useVersionedForm({manualProgress:goal.manualProgress,currentValue:String(Number(goal.currentValue??0))},goal.version,goalProgressAction,{syncOnVersionChange:true});
  const manual=goal.measurementType==="manual",money=goal.measurementType==="money";
  return <form action={action} onSubmit={submit} className="entry-form goal-progress-form" aria-label="Atualizar progresso"><input type="hidden" name="id" value={goal.id}/><input type="hidden" name="expectedVersion" value={version}/>{manual?<label>Progresso atual (%)<input type="number" name="manualProgress" min={0} max={100} required value={draft.manualProgress} onChange={e=>setDraft({...draft,manualProgress:Number(e.target.value)})} disabled={disabled}/></label>:<label>{money?"Valor atual (R$)":`Quantidade atual (${goal.measurementUnit})`}<input name="currentValue" inputMode="decimal" required pattern={money?"[0-9]+([.,][0-9]{1,2})?":"[0-9]+([.,][0-9]{1,6})?"} value={draft.currentValue} onChange={e=>setDraft({...draft,currentValue:e.target.value})} disabled={disabled}/></label>}<button className="button primary" disabled={disabled}>{pending?"Salvando…":"Registrar progresso"}</button>{state.message&&<p role="status" className={state.status==="error"?"form-error":"form-success"}>{state.message}</p>}</form>;
}
