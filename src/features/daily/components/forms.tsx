"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Input, Form, Field, Textarea, Select } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

import { ActionGroup } from "@/components/ui/action-group";

import { ActionLink } from "@/components/ui/action-link";

import { useVersionedForm } from "@/hooks/use-versioned-form";
import { durationLabel, MAX_TASK_DURATION_MINUTES } from "../task-duration";
import { ContextHelp } from "@/components/ui/context-help";


import { HabitRecordingFields } from "./recording-fields";
import { habitRecordingMode, type HabitRecordingMode } from "../habit-recording";
import { RemovalLink } from "@/features/removal/link";
import type { HabitFrequency } from "../habit-period";
import { WeekdayChoices } from "@/components/forms/weekday-choices";
import { Check, Plus, LoaderCircle } from "lucide-react";
import { useActionState, useId, useRef, useState } from "react";
import { archiveHabitAction, captureAction, createHabitAction, habitLogAction, planAction, taskAction } from "../actions";
import { initialState, type ActionState } from "../domain";

function Feedback({ state }: { state: ActionState }) {
  return state.message ? <FormMessage tone={state.status === "error" ? "error" : "success"} role="status">{state.message}</FormMessage> : null;
}
export function CaptureForm({ date = "", projectId = "", goalId = "" }: { date?: string; projectId?: string; goalId?: string }) {
  const form = useRef<HTMLFormElement>(null);
  const id = useId();
  const [state, action, pending] = useActionState(async (previous: ActionState, data: FormData) => {
    const result = await captureAction(previous, data);
    if (result.status === "success") form.current?.reset();
    return result;
  }, initialState);
  return <form ref={form} action={action} className="capture-form">
    <input name="goalId" type="hidden" value={goalId} /><input name="scheduledDate" type="hidden" value={date} /><input name="projectId" type="hidden" value={projectId} />
    <label className="sr-only" htmlFor={id}>Nova tarefa</label>
    <div className="capture-line"><Input id={id} name="title" placeholder="O que você precisa fazer?" required maxLength={240} autoComplete="off" /><ActionButton variant="primary" type="submit" className="capture-submit" aria-label={pending ? "Adicionando tarefa" : "Adicionar tarefa"} disabled={pending}>{pending ? <LoaderCircle size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}<span>{pending ? "Adicionando…" : "Adicionar tarefa"}</span></ActionButton></div>
    <Feedback state={state.status === "success" && !date ? { ...state, message: goalId ? "Tarefa adicionada à meta e ao Inbox." : projectId ? "Tarefa adicionada ao projeto e ao Inbox." : "Tarefa salva no Inbox." } : state} />
  </form>;
}

export type TaskView = { id: string; title: string; description: string | null; status: "inbox" | "todo" | "in_progress" | "done" | "canceled"; scheduledDate: string | null; scheduledTime?: string | null; durationMinutes?: number | null; version: number };
export function TaskRow({ task, today }: { task: TaskView; today: string }) {
  const [state, action, pending] = useActionState(taskAction, initialState);
  const overdue = !!task.scheduledDate && task.scheduledDate < today && task.status !== "done" && task.status !== "canceled";
  return <li className={`task-row ${task.status === "done" ? "task-done" : ""}`} data-overdue={overdue}>
    <form action={action} className="task-toggle"><input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={task.version} /><input type="hidden" name="title" value={task.title} /><input type="hidden" name="description" value={task.description ?? ""} /><input type="hidden" name="scheduledDate" value={task.scheduledDate ?? ""} /><input type="hidden" name="status" value={task.status === "done" ? "todo" : "done"} />
      <button className="completion-button" aria-label={`${task.status === "done" ? "Reabrir" : "Concluir"} ${task.title}`} aria-pressed={task.status === "done"} disabled={pending}>{task.status === "done" && <Check size={16} aria-hidden="true" />}</button>
    </form>
    <div className="task-body"><strong>{task.title}</strong><div className="task-meta"><span className={task.status === "done" ? "status-tone" : undefined} data-tone={task.status === "done" ? "success" : undefined}>{({ inbox: "Inbox", todo: "A fazer", in_progress: "Em andamento", done: "Concluída", canceled: "Cancelada" })[task.status]}</span><span className={overdue ? "status-tone" : undefined} data-tone={overdue ? "danger" : undefined}>{overdue && "Atrasada · "}{task.scheduledDate === today ? "Hoje" : task.scheduledDate ? task.scheduledDate.split("-").reverse().join("/") : "Sem data"}</span>{(task.scheduledTime || task.durationMinutes) && <span className="task-time-label">{task.scheduledTime && `${task.scheduledTime} · `}{task.durationMinutes && durationLabel(task.durationMinutes)}</span>}</div><ActionLink className="task-context-link" variant="subtle" href={`/tasks/${task.id}`}>Área, projeto e metas</ActionLink><Feedback state={state} />
      <details className="task-details"><summary>Editar e planejar</summary><TaskEditor key={task.version} task={task} /><RemovalLink kind="task" id={task.id} /></details>
    </div>
  </li>;
}
function TaskEditor({ task }: { task: TaskView }) {
  const { draft, setDraft, state, action, submit, disabled, pending, version } = useVersionedForm({ title: task.title, description: task.description ?? "", scheduledDate: task.scheduledDate ?? "", scheduledTime: task.scheduledTime ?? "", durationMinutes: task.durationMinutes == null ? "" : String(task.durationMinutes), status: task.status }, task.version, taskAction);
  return <Form action={action} onSubmit={submit}>
    <input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={version} />
    <fieldset className="task-editor-fields" disabled={disabled}>
    <Field>Tarefa<Input name="title" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} maxLength={240} required /></Field>
    <Field>Descrição<Textarea name="description" value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} maxLength={20000} rows={3} /></Field>
    <div className="field-pair"><Field>Planejada para<Input name="scheduledDate" type="date" value={draft.scheduledDate} onChange={e => setDraft({ ...draft, scheduledDate: e.target.value, scheduledTime: e.target.value ? draft.scheduledTime : "" })} min="1900-01-01" max="2199-12-31" /></Field><Field>Status<Select aria-label="Status" name="status" value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as TaskView["status"] })}><option value="inbox">Inbox</option><option value="todo">A fazer</option><option value="in_progress">Em andamento</option><option value="done">Concluída</option><option value="canceled">Cancelada</option></Select></Field></div>
    <div className="field-pair"><Field>Horário<Input name="scheduledTime" type="time" value={draft.scheduledTime} onChange={e => setDraft({ ...draft, scheduledTime: e.target.value })} disabled={!draft.scheduledDate} step={60} /></Field><Field>Duração (min)<Input name="durationMinutes" type="number" min={1} max={MAX_TASK_DURATION_MINUTES} step={1} value={draft.durationMinutes} onChange={e => setDraft({ ...draft, durationMinutes: e.target.value })} required={!!draft.scheduledTime} /></Field></div>
    </fieldset><ActionGroup><ActionButton variant="primary" type="submit" disabled={disabled}>{pending ? "Salvando…" : "Salvar tarefa"}</ActionButton><ActionButton type="submit" name="archive" value="yes" disabled={disabled}>Arquivar</ActionButton><ContextHelp label="Horário e duração">A duração é uma estimativa, mesmo sem data ou horário. Para reservar um bloco no calendário, preencha data, horário e duração. Os horários seguem o fuso das suas configurações. O bloco fica no app e não cria eventos no Google ou iCloud. Remover a data também remove o horário; a estimativa é mantida.</ContextHelp></ActionGroup><Feedback state={state} />
  </Form>;
}
export function PlanForm({ date, version, notes, slots, tasks }: { date: string; version: number; notes: string; slots: string[]; tasks: TaskView[] }) {
  const [state, action, pending] = useActionState(planAction, initialState);
  return <Form action={action}><input name="date" type="hidden" value={date} /><input name="expectedVersion" type="hidden" value={version} />
    {["Prioridade principal", "Prioridade secundária 1", "Prioridade secundária 2", "Prioridade secundária 3"].map((label, slot) => <Field key={slot}>{label}<Select key={slots[slot] ?? ""} name={["main", "secondary1", "secondary2", "secondary3"][slot]} defaultValue={slots[slot] ?? ""}><option value="">Escolher tarefa deste dia</option>{tasks.filter(task => task.status !== "canceled").map(task => <option value={task.id} key={task.id}>{task.title}</option>)}</Select></Field>)}
    <Field>Notas do dia<Textarea name="notes" defaultValue={notes} rows={4} maxLength={20000} placeholder="O que merece sua atenção hoje?" /></Field>
    <ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar planejamento"}</ActionButton><Feedback state={state} />
  </Form>;
}
export function HabitForm({ areas }: { areas: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createHabitAction, initialState);
  const [frequency, setFrequency] = useState<HabitFrequency>("daily");
  return <Form action={action}><Field>Nome do hábito<Input name="name" required maxLength={240} placeholder="Ex.: Caminhar" /></Field><Field>Área da vida<Select name="areaId" required>{areas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}</Select></Field>
    <Field>Frequência<Select name="frequency" value={frequency} onChange={event => setFrequency(event.target.value as HabitFrequency)}><option value="daily">Todos os dias</option><option value="weekdays">Dias específicos</option><option value="weekly">Meta por semana</option><option value="monthly">Meta por mês</option></Select></Field>
    {frequency === "weekdays" && <WeekdayChoices />}
    <HabitRecordingFields frequency={frequency} />
    {(frequency === "weekly" || frequency === "monthly") && <ContextHelp label="Como funciona">Registre a quantidade em cada data. O app soma o período; dias sem registro não são tratados como falha. A semana segue suas preferências. Períodos parciais e pausas não reduzem a meta automaticamente.</ContextHelp>}
    <ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Criando…" : "Criar hábito"}</ActionButton><Feedback state={state} />
  </Form>;
}
export function HabitCheck({ habit, date, future, period }: { period?: { startsOn: string; endsOn: string; total: string; completed: boolean }; habit: { recordingMode?: HabitRecordingMode | null; id: string; name: string; target: string; unit: string; quantity: string; version: number; completed: boolean; frequency?: HabitFrequency }; date: string; future: boolean }) {
  const [state, action, pending] = useActionState(habitLogAction, initialState);
  const grouped = habit.frequency === "weekly" || habit.frequency === "monthly";
  const periodLabel = habit.frequency === "weekly" ? "semana" : "mês";
  const completed = grouped && period ? period.completed : habit.completed;
  const check = habitRecordingMode(habit) === "check", checked = Number(habit.quantity) > 0;
  return <article className="habit-row"><div className="habit-heading"><h3>{habit.name}</h3><span className="outline-label">{completed ? grouped ? "Meta do período atingida" : "Concluído" : check && !grouped ? "Pendente" : `Meta: ${Number(habit.target)} ${habit.unit}${grouped ? ` / ${periodLabel}` : ""}`}</span></div>{grouped && period && <div className="habit-period-summary"><strong>{period.total} / {Number(habit.target)} {habit.unit} {periodLabel === "semana" ? "na semana" : "no mês"}</strong><progress value={Math.min(Number(period.total), Number(habit.target))} max={Number(habit.target)} aria-label={`Progresso ${habit.name} no período`} /><span>{period.startsOn.split("-").reverse().join("/")} a {period.endsOn.split("-").reverse().join("/")} · Até esta data</span></div>}<form action={action} className="habit-record"><input type="hidden" name="id" value={habit.id} /><input type="hidden" name="date" value={date} /><input type="hidden" name="expectedVersion" value={habit.version} />{check ? <><input type="hidden" name="quantity" value={checked ? "0" : "1"} /><button type="submit" role="checkbox" aria-checked={checked} aria-label={`${checked ? "Desmarcar" : "Marcar"} ${habit.name}`} className={`habit-check-button ${checked ? "is-checked" : ""}`} disabled={pending || future}><span className="habit-check-mark">{checked && <Check size={20} aria-hidden="true" />}</span><span>{checked ? "Feito" : "Marcar como feito"}</span></button></> : <><Field>{grouped ? "Quantidade nesta data" : "Quantidade"} ({habit.unit})<Input name="quantity" defaultValue={String(Number(habit.quantity))} inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,6})?" disabled={future} /></Field><ActionButton type="submit" disabled={pending || future}>{pending ? "Salvando…" : "Registrar"}</ActionButton></>}</form><Feedback state={state} /></article>;
}
export function ArchiveHabitButton({ id, version }: { id: string; version: number }) {
  const [state, action, pending] = useActionState(archiveHabitAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><ActionButton type="submit" disabled={pending}>Arquivar hábito</ActionButton><Feedback state={state} /></form>;
}
