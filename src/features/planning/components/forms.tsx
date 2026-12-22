"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Field, Checkbox, Form, Input, Select, Textarea } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

import { ActionGroup } from "@/components/ui/action-group";

import { projectStatuses, projectStatusLabels } from "../domain";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState } from "react";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { measurementLabels,measurementTypes,resolveMeasurement,type MeasurementType } from "../goal-measurement";
import type { goals, projects } from "@/lib/db/schema";
import { initialState, type ActionState } from "@/features/daily/domain";
import { goalAction, habitGoalsAction, projectAction, taskLinksAction, weekAction } from "../actions";

export type Options = { areas: { id: string; name: string; archivedAt?: Date | null }[]; projects: { id: string; title: string; archivedAt?: Date | null }[]; goals: { id: string; title: string }[] };
function AreaChoices({ areas, selected }: { areas: Options["areas"]; selected?: string | null }) {
  return <>{areas.filter(area => !area.archivedAt || area.id === selected).map(area => <option key={area.id} value={area.id}>{area.name}{area.archivedAt ? " (arquivada)" : ""}</option>)}</>;
}
export function Feedback({ state }: { state: ActionState }) { return state.message ? <FormMessage tone={state.status === "error" ? "error" : "success"} role="status">{state.message}</FormMessage> : null; }
function GoalChoices({ options, selected }: { options: Options["goals"]; selected: string[] }) {
  return <fieldset className="check-list"><legend>Metas vinculadas</legend>{options.length ? options.map(goal => <Field layout="choice" key={goal.id}><Checkbox className="styled-checkbox" name="goalIds" value={goal.id} defaultChecked={selected.includes(goal.id)} /><span>{goal.title}</span></Field>) : <p className="field-help">Nenhuma meta disponível.</p>}</fieldset>;
}
export function GoalForm({ value, options }: { value?: typeof goals.$inferSelect; options: Options }) {
  const initial={title:value?.title??"",areaId:value?.areaId??options.areas.find(area=>!area.archivedAt)?.id??"",description:value?.description??"",horizonMonths:value?.horizonMonths??6,dueDate:value?.dueDate??"",status:value?.status??"planned",manualProgress:value?.manualProgress??0,measurementType:value?.measurementType??"manual",baselineValue:String(Number(value?.baselineValue??0)),targetValue:String(Number(value?.targetValue??1)),currentValue:String(Number(value?.currentValue??0)),measurementUnit:value?.measurementUnit??""};
  const {draft,setDraft,version,state,action,pending,disabled,submit}=useVersionedForm(initial,value?.version??0,goalAction,{resetOnSuccess:!value,syncOnVersionChange:!!value});
  let preview:number|undefined;try {preview=resolveMeasurement(draft).manualProgress;}catch{}
  const measured=draft.measurementType!=="manual",money=draft.measurementType==="money";
  return <Form action={action} onSubmit={submit}><input type="hidden" name="id" value={value?.id??""}/><input type="hidden" name="expectedVersion" value={version}/>
    <Field>Título da meta<Input name="title" required maxLength={240} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} disabled={disabled}/></Field>
    <Field>Área da vida<Select name="areaId" required value={draft.areaId} onChange={e=>setDraft({...draft,areaId:e.target.value})} disabled={disabled}><AreaChoices areas={options.areas} selected={value?.areaId}/></Select></Field>
    <Field>Resultado esperado<Textarea name="description" rows={3} maxLength={20000} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} disabled={disabled}/></Field>
    <div className="field-pair"><div className="field-with-help"><Field>Horizonte em meses<Input name="horizonMonths" type="number" min={1} max={1200} required value={draft.horizonMonths} onChange={e=>setDraft({...draft,horizonMonths:Number(e.target.value)})} disabled={disabled}/></Field><ContextHelp label="Horizonte em meses">6, 24, 60 meses ou um período seu. O prazo é definido separadamente.</ContextHelp></div><Field>Prazo da meta<Input name="dueDate" type="date" min="1900-01-01" max="2199-12-31" value={draft.dueDate} onChange={e=>setDraft({...draft,dueDate:e.target.value})} disabled={disabled}/></Field></div>
    <Field>Status da meta<Select name="status" value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as typeof draft.status})} disabled={disabled}><option value="planned">Planejada</option><option value="active">Ativa</option><option value="paused">Pausada</option><option value="completed">Concluída</option><option value="canceled">Cancelada</option></Select></Field>
    <Field>Como acompanhar<Select name="measurementType" value={draft.measurementType} onChange={e=>setDraft({...draft,measurementType:e.target.value as MeasurementType})} disabled={disabled}>{measurementTypes.map(type=><option key={type} value={type}>{measurementLabels[type]}</option>)}</Select></Field>
    {measured?<><input name="manualProgress" type="hidden" value={draft.manualProgress}/>{!money&&<Field>Unidade<Input name="measurementUnit" value={draft.measurementUnit} onChange={e=>setDraft({...draft,measurementUnit:e.target.value})} required maxLength={40} placeholder="livros, kg, clientes…" disabled={disabled}/></Field>}<div className="goal-measure-fields">{([{name:"baselineValue",label:"Valor inicial"},{name:"targetValue",label:"Meta"},{name:"currentValue",label:"Valor atual"}]as const).map(({name,label})=><Field key={name}>{label}{money?" (R$)":""}<Input name={name} inputMode="decimal" pattern={money?"[0-9]+([.,][0-9]{1,2})?":"[0-9]+([.,][0-9]{1,6})?"} required value={draft[name]} onChange={e=>setDraft({...draft,[name]:e.target.value})} disabled={disabled}/></Field>)}</div>{preview!==undefined&&<p className="goal-measure-preview">{preview}% calculado</p>}</>:<Field>Progresso informado (%)<Input name="manualProgress" type="number" min={0} max={100} required value={draft.manualProgress} onChange={e=>setDraft({...draft,manualProgress:Number(e.target.value)})} disabled={disabled}/></Field>}
    <ContextHelp label="Progresso da meta">No modo manual, você informa o percentual. Em quantidade ou valor, o percentual é calculado entre o valor inicial e a meta, inclusive para redução. Use números sem separador de milhar; valores em reais aceitam duas casas decimais. Mudanças preservam os valores anteriores no histórico. Tarefas, hábitos, contas e planilhas não alteram estes números automaticamente; o status da meta é definido separadamente.</ContextHelp>
    <ActionGroup><ActionButton variant="primary" type="submit" disabled={disabled}>{pending?"Salvando…":value?"Salvar meta":"Criar meta"}</ActionButton>{value&&<ActionButton type="submit" name="archive" value="yes" disabled={disabled}>Arquivar meta</ActionButton>}</ActionGroup><Feedback state={state}/>
  </Form>;
}
export function ProjectForm({ value, options, goalIds = [], defaultAreaId }: { value?: typeof projects.$inferSelect; options: Options; goalIds?: string[]; defaultAreaId?: string }) {
  const [state, action, pending] = useActionState(projectAction, initialState);
  return <Form action={action}><input type="hidden" name="id" value={value?.id ?? ""} /><input type="hidden" name="expectedVersion" value={value?.version ?? 0} />
    <Field>Título do projeto<Input name="title" defaultValue={value?.title ?? ""} required maxLength={240} /></Field><Field>Área da vida<Select name="areaId" defaultValue={value?.areaId ?? defaultAreaId} required><AreaChoices areas={options.areas} selected={value?.areaId} /></Select></Field>
    <Field>Descrição do projeto<Textarea name="description" defaultValue={value?.description ?? ""} rows={3} maxLength={20000} /></Field><div className="field-pair"><Field>Início do projeto (opcional)<Input name="startDate" type="date" defaultValue={value?.startDate ?? ""} min="1900-01-01" max="2199-12-31" /></Field><Field>Prazo do projeto (opcional)<Input name="dueDate" type="date" defaultValue={value?.dueDate ?? ""} min="1900-01-01" max="2199-12-31" /></Field></div>
    <Field>Status do projeto<Select name="status" defaultValue={value?.status ?? "not_started"}>{projectStatuses.map(status => <option key={status} value={status}>{projectStatusLabels[status]}</option>)}</Select></Field><GoalChoices options={options.goals} selected={goalIds} />
    <ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : value ? "Salvar projeto" : "Criar projeto"}</ActionButton>{value && <ActionButton type="submit" name="archive" value="yes" disabled={pending}>Arquivar projeto</ActionButton>}</ActionGroup><Feedback state={state} />
  </Form>;
}
export function TaskLinksForm({ task, options, goalIds }: { task: { id: string; version: number; areaId: string | null; projectId: string | null }; options: Options; goalIds: string[] }) {
  const [state, action, pending] = useActionState(taskLinksAction, initialState);
  return <Form action={action}><input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={task.version} />
    <Field>Área da tarefa<Select name="areaId" defaultValue={task.areaId ?? ""}><option value="">Sem área</option><AreaChoices areas={options.areas} selected={task.areaId} /></Select></Field><Field>Projeto da tarefa<Select name="projectId" defaultValue={task.projectId ?? ""}><option value="">Sem projeto</option>{options.projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</Select></Field><ContextHelp label="Como funciona">Trocar o projeto preserva a área escolhida acima.</ContextHelp><GoalChoices options={options.goals} selected={goalIds} /><ActionButton variant="primary" type="submit" disabled={pending}>Salvar vínculos</ActionButton><Feedback state={state} />
  </Form>;
}
export function WeekForm({ startsOn, version, notes, slots, tasks }: { startsOn: string; version: number; notes: string; slots: string[]; tasks: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState(weekAction, initialState);
  return <Form action={action}><input type="hidden" name="startsOn" value={startsOn} /><input type="hidden" name="expectedVersion" value={version} />{[0, 1, 2].map(slot => <Field key={slot}>Prioridade da semana {slot + 1}<Select key={slots[slot]} name={["first", "second", "third"][slot]} defaultValue={slots[slot] ?? ""}><option value="">Escolher tarefa desta semana</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</Select></Field>)}<Field>Notas da semana<Textarea name="notes" defaultValue={notes} rows={5} maxLength={20000} /></Field><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar semana"}</ActionButton><Feedback state={state} /></Form>;
}

export function HabitGoalsForm({ id, version, options, selected }: { id: string; version: number; options: Options["goals"]; selected: string[] }) {
  const [state, action, pending] = useActionState(habitGoalsAction, initialState);
  return <Form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><GoalChoices options={options} selected={selected} /><ContextHelp label="Como funciona">Um hábito pode contribuir para várias metas. Os registros continuam únicos; os vínculos não alteram o progresso informado da meta.</ContextHelp><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar metas do hábito"}</ActionButton><Feedback state={state} /></Form>;
}
