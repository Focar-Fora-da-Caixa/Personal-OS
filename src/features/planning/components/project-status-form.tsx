"use client";
import { ArrowRight } from "lucide-react";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { projectStatusLabels,projectStatuses,type ProjectStatus } from "../domain";
import { projectStatusAction } from "../actions";
export function ProjectStatusForm({ project }: {project:{id:string;title:string;status:ProjectStatus;version:number}}) {
  const {state,action,pending,draft,setDraft,version,submit,disabled}=useVersionedForm(project.status,project.version,projectStatusAction);
  return <form action={action} onSubmit={submit} className="board-move"><input type="hidden" name="id" value={project.id}/><input type="hidden" name="expectedVersion" value={version}/><label>Mover para<select name="status" aria-label={`Status de ${project.title}`} value={draft} onChange={event=>setDraft(event.target.value as ProjectStatus)} disabled={disabled}>{projectStatuses.map(status=><option key={status} value={status}>{projectStatusLabels[status]}</option>)}</select></label><button className="button quiet" aria-label={`Mover ${project.title}`} disabled={disabled||draft===project.status}>{pending?"Movendo…":"Mover"}<ArrowRight size={14} aria-hidden="true"/></button>{state.message&&<p role="status" className={state.status==="error"?"form-error":"form-success"}>{state.message}</p>}</form>;
}
