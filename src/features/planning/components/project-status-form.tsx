"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Field, Select } from "@/components/ui/form-controls";

import { ArrowRight } from "lucide-react";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { projectStatusLabels,projectStatuses,type ProjectStatus } from "../domain";
import { projectStatusAction } from "../actions";
export function ProjectStatusForm({ project }: {project:{id:string;title:string;status:ProjectStatus;version:number}}) {
  const {state,action,pending,draft,setDraft,version,submit,disabled}=useVersionedForm(project.status,project.version,projectStatusAction);
  return <form action={action} onSubmit={submit} className="board-move"><input type="hidden" name="id" value={project.id}/><input type="hidden" name="expectedVersion" value={version}/><Field>Mover para<Select name="status" aria-label={`Status de ${project.title}`} value={draft} onChange={event=>setDraft(event.target.value as ProjectStatus)} disabled={disabled}>{projectStatuses.map(status=><option key={status} value={status}>{projectStatusLabels[status]}</option>)}</Select></Field><ActionButton type="submit" aria-label={`Mover ${project.title}`} disabled={disabled||draft===project.status}>{pending?"Movendo…":"Mover"}<ArrowRight size={14} aria-hidden="true"/></ActionButton>{state.message&&<FormMessage role="status" tone={state.status==="error"?"error":"success"}>{state.message}</FormMessage>}</form>;
}
