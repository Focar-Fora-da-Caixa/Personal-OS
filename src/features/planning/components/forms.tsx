"use client";
import { projectStatuses, projectStatusLabels } from "../domain";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState } from "react";
import type { goals, projects } from "@/lib/db/schema";
import { initialState, type ActionState } from "@/features/daily/domain";
import { goalAction, habitGoalsAction, projectAction, taskLinksAction, weekAction } from "../actions";

export type Options = { areas: { id: string; name: string; archivedAt?: Date | null }[]; projects: { id: string; title: string; archivedAt?: Date | null }[]; goals: { id: string; title: string }[] };
function AreaChoices({ areas, selected }: { areas: Options["areas"]; selected?: string | null }) {
  return <>{areas.filter(area => !area.archivedAt || area.id === selected).map(area => <option key={area.id} value={area.id}>{area.name}{area.archivedAt ? " (arquivada)" : ""}</option>)}</>;
}
export function Feedback({ state }: { state: ActionState }) { return state.message ? <p className={state.status === "error" ? "form-error" : "form-success"} role="status">{state.message}</p> : null; }
function GoalChoices({ options, selected }: { options: Options["goals"]; selected: string[] }) {
  return <fieldset className="check-list"><legend>Metas vinculadas</legend>{options.length ? options.map(goal => <label key={goal.id}><input className="styled-checkbox" type="checkbox" name="goalIds" value={goal.id} defaultChecked={selected.includes(goal.id)} /><span>{goal.title}</span></label>) : <p className="field-help">Nenhuma meta disponível.</p>}</fieldset>;
}
export function GoalForm({ value, options }: { value?: typeof goals.$inferSelect; options: Options }) {
  const [state, action, pending] = useActionState(goalAction, initialState);
  return <form action={action} className="entry-form"><input type="hidden" name="id" value={value?.id ?? ""} /><input type="hidden" name="expectedVersion" value={value?.version ?? 0} />
    <label>Título da meta<input name="title" defaultValue={value?.title ?? ""} required maxLength={240} /></label>
    <label>Área da vida<select name="areaId" defaultValue={value?.areaId} required><AreaChoices areas={options.areas} selected={value?.areaId} /></select></label>
    <label>Resultado esperado<textarea name="description" defaultValue={value?.description ?? ""} rows={3} maxLength={20000} /></label>
    <div className="field-pair"><div className="field-with-help"><label>Horizonte em meses<input name="horizonMonths" type="number" min={1} max={1200} defaultValue={value?.horizonMonths ?? 6} required /></label><ContextHelp label="Horizonte em meses">6, 24, 60 meses ou um período seu. O prazo é definido separadamente.</ContextHelp></div><label>Prazo da meta<input name="dueDate" type="date" defaultValue={value?.dueDate ?? ""} min="1900-01-01" max="2199-12-31" /></label></div>
    <div className="field-pair"><label>Status da meta<select name="status" defaultValue={value?.status ?? "planned"}><option value="planned">Planejada</option><option value="active">Ativa</option><option value="paused">Pausada</option><option value="completed">Concluída</option><option value="canceled">Cancelada</option></select></label><label>Progresso informado (%)<input name="manualProgress" type="number" min={0} max={100} defaultValue={value?.manualProgress ?? 0} required /></label></div><ContextHelp label="Como funciona">Você atualiza o progresso desta meta. Concluir tarefas não altera esse percentual automaticamente.</ContextHelp>
    <div className="form-actions"><button className="button primary" disabled={pending}>{pending ? "Salvando…" : value ? "Salvar meta" : "Criar meta"}</button>{value && <button className="button quiet" name="archive" value="yes" disabled={pending}>Arquivar meta</button>}</div><Feedback state={state} />
  </form>;
}
export function ProjectForm({ value, options, goalIds = [], defaultAreaId }: { value?: typeof projects.$inferSelect; options: Options; goalIds?: string[]; defaultAreaId?: string }) {
  const [state, action, pending] = useActionState(projectAction, initialState);
  return <form action={action} className="entry-form"><input type="hidden" name="id" value={value?.id ?? ""} /><input type="hidden" name="expectedVersion" value={value?.version ?? 0} />
    <label>Título do projeto<input name="title" defaultValue={value?.title ?? ""} required maxLength={240} /></label><label>Área da vida<select name="areaId" defaultValue={value?.areaId ?? defaultAreaId} required><AreaChoices areas={options.areas} selected={value?.areaId} /></select></label>
    <label>Descrição do projeto<textarea name="description" defaultValue={value?.description ?? ""} rows={3} maxLength={20000} /></label><div className="field-pair"><label>Início do projeto (opcional)<input name="startDate" type="date" defaultValue={value?.startDate ?? ""} min="1900-01-01" max="2199-12-31" /></label><label>Prazo do projeto (opcional)<input name="dueDate" type="date" defaultValue={value?.dueDate ?? ""} min="1900-01-01" max="2199-12-31" /></label></div>
    <label>Status do projeto<select name="status" defaultValue={value?.status ?? "not_started"}>{projectStatuses.map(status => <option key={status} value={status}>{projectStatusLabels[status]}</option>)}</select></label><GoalChoices options={options.goals} selected={goalIds} />
    <div className="form-actions"><button className="button primary" disabled={pending}>{pending ? "Salvando…" : value ? "Salvar projeto" : "Criar projeto"}</button>{value && <button className="button quiet" name="archive" value="yes" disabled={pending}>Arquivar projeto</button>}</div><Feedback state={state} />
  </form>;
}
export function TaskLinksForm({ task, options, goalIds }: { task: { id: string; version: number; areaId: string | null; projectId: string | null }; options: Options; goalIds: string[] }) {
  const [state, action, pending] = useActionState(taskLinksAction, initialState);
  return <form action={action} className="entry-form"><input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={task.version} />
    <label>Área da tarefa<select name="areaId" defaultValue={task.areaId ?? ""}><option value="">Sem área</option><AreaChoices areas={options.areas} selected={task.areaId} /></select></label><label>Projeto da tarefa<select name="projectId" defaultValue={task.projectId ?? ""}><option value="">Sem projeto</option>{options.projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label><ContextHelp label="Como funciona">Trocar o projeto preserva a área escolhida acima.</ContextHelp><GoalChoices options={options.goals} selected={goalIds} /><button className="button primary" disabled={pending}>Salvar vínculos</button><Feedback state={state} />
  </form>;
}
export function WeekForm({ startsOn, version, notes, slots, tasks }: { startsOn: string; version: number; notes: string; slots: string[]; tasks: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState(weekAction, initialState);
  return <form action={action} className="entry-form"><input type="hidden" name="startsOn" value={startsOn} /><input type="hidden" name="expectedVersion" value={version} />{[0, 1, 2].map(slot => <label key={slot}>Prioridade da semana {slot + 1}<select key={slots[slot]} name={["first", "second", "third"][slot]} defaultValue={slots[slot] ?? ""}><option value="">Escolher tarefa desta semana</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>)}<label>Notas da semana<textarea name="notes" defaultValue={notes} rows={5} maxLength={20000} /></label><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar semana"}</button><Feedback state={state} /></form>;
}

export function HabitGoalsForm({ id, version, options, selected }: { id: string; version: number; options: Options["goals"]; selected: string[] }) {
  const [state, action, pending] = useActionState(habitGoalsAction, initialState);
  return <form action={action} className="entry-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><GoalChoices options={options} selected={selected} /><ContextHelp label="Como funciona">Um hábito pode contribuir para várias metas. Os registros continuam únicos; os vínculos não alteram o progresso informado da meta.</ContextHelp><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar metas do hábito"}</button><Feedback state={state} /></form>;
}
