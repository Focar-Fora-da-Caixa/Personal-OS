"use client";
import { ContextHelp } from "@/components/ui/context-help";


import Link from "next/link";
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
  return state.message ? <p className={state.status === "error" ? "form-error" : "form-success"} role="status">{state.message}</p> : null;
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
    <div className="capture-line"><input id={id} name="title" placeholder="O que você precisa fazer?" required maxLength={240} autoComplete="off" /><button className="button primary capture-submit" aria-label={pending ? "Adicionando tarefa" : "Adicionar tarefa"} disabled={pending}>{pending ? <LoaderCircle size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}<span>{pending ? "Adicionando…" : "Adicionar tarefa"}</span></button></div>
    <Feedback state={state.status === "success" && !date ? { ...state, message: goalId ? "Tarefa adicionada à meta e ao Inbox." : projectId ? "Tarefa adicionada ao projeto e ao Inbox." : "Tarefa salva no Inbox." } : state} />
  </form>;
}

export type TaskView = { id: string; title: string; description: string | null; status: "inbox" | "todo" | "in_progress" | "done" | "canceled"; scheduledDate: string | null; version: number };
export function TaskRow({ task, today }: { task: TaskView; today: string }) {
  const [state, action, pending] = useActionState(taskAction, initialState);
  const overdue = !!task.scheduledDate && task.scheduledDate < today && task.status !== "done" && task.status !== "canceled";
  return <li className={`task-row ${task.status === "done" ? "task-done" : ""}`} data-overdue={overdue}>
    <form action={action} className="task-toggle"><input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={task.version} /><input type="hidden" name="title" value={task.title} /><input type="hidden" name="description" value={task.description ?? ""} /><input type="hidden" name="scheduledDate" value={task.scheduledDate ?? ""} /><input type="hidden" name="status" value={task.status === "done" ? "todo" : "done"} />
      <button className="completion-button" aria-label={`${task.status === "done" ? "Reabrir" : "Concluir"} ${task.title}`} aria-pressed={task.status === "done"} disabled={pending}>{task.status === "done" && <Check size={16} aria-hidden="true" />}</button>
    </form>
    <div className="task-body"><strong>{task.title}</strong><div className="task-meta"><span className={task.status === "done" ? "status-tone" : undefined} data-tone={task.status === "done" ? "success" : undefined}>{({ inbox: "Inbox", todo: "A fazer", in_progress: "Em andamento", done: "Concluída", canceled: "Cancelada" })[task.status]}</span><span className={overdue ? "status-tone" : undefined} data-tone={overdue ? "danger" : undefined}>{overdue && "Atrasada · "}{task.scheduledDate === today ? "Hoje" : task.scheduledDate ? task.scheduledDate.split("-").reverse().join("/") : "Sem data"}</span></div><Link className="text-link task-context-link" href={`/tasks/${task.id}`}>Área, projeto e metas</Link><Feedback state={state} />
      <details className="task-details"><summary>Editar e planejar</summary><TaskEditor key={task.version} task={task} /><RemovalLink kind="task" id={task.id} /></details>
    </div>
  </li>;
}
function TaskEditor({ task }: { task: TaskView }) {
  const [state, action, pending] = useActionState(taskAction, initialState);
  return <form className="entry-form" action={action}>
    <input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={task.version} />
    <label>Tarefa<input name="title" defaultValue={task.title} maxLength={240} required /></label>
    <label>Descrição<textarea name="description" defaultValue={task.description ?? ""} maxLength={20000} rows={3} /></label>
    <div className="field-pair"><label>Planejada para<input name="scheduledDate" type="date" defaultValue={task.scheduledDate ?? ""} min="1900-01-01" max="2199-12-31" /></label><label>Status<select name="status" defaultValue={task.status}><option value="inbox">Inbox</option><option value="todo">A fazer</option><option value="in_progress">Em andamento</option><option value="done">Concluída</option><option value="canceled">Cancelada</option></select></label></div>
    <div className="form-actions"><button className="button primary" disabled={pending}>Salvar tarefa</button><button className="button quiet" name="archive" value="yes" disabled={pending}>Arquivar</button></div><Feedback state={state} />
  </form>;
}
export function PlanForm({ date, version, notes, slots, tasks }: { date: string; version: number; notes: string; slots: string[]; tasks: TaskView[] }) {
  const [state, action, pending] = useActionState(planAction, initialState);
  return <form action={action} className="entry-form"><input name="date" type="hidden" value={date} /><input name="expectedVersion" type="hidden" value={version} />
    {["Prioridade principal", "Prioridade secundária 1", "Prioridade secundária 2", "Prioridade secundária 3"].map((label, slot) => <label key={slot}>{label}<select key={slots[slot] ?? ""} name={["main", "secondary1", "secondary2", "secondary3"][slot]} defaultValue={slots[slot] ?? ""}><option value="">Escolher tarefa deste dia</option>{tasks.filter(task => task.status !== "canceled").map(task => <option value={task.id} key={task.id}>{task.title}</option>)}</select></label>)}
    <label>Notas do dia<textarea name="notes" defaultValue={notes} rows={4} maxLength={20000} placeholder="O que merece sua atenção hoje?" /></label>
    <button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar planejamento"}</button><Feedback state={state} />
  </form>;
}
export function HabitForm({ areas }: { areas: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(createHabitAction, initialState);
  const [frequency, setFrequency] = useState<HabitFrequency>("daily");
  return <form action={action} className="entry-form"><label>Nome do hábito<input name="name" required maxLength={240} placeholder="Ex.: Caminhar" /></label><label>Área da vida<select name="areaId" required>{areas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}</select></label>
    <label>Frequência<select name="frequency" value={frequency} onChange={event => setFrequency(event.target.value as HabitFrequency)}><option value="daily">Todos os dias</option><option value="weekdays">Dias específicos</option><option value="weekly">Meta por semana</option><option value="monthly">Meta por mês</option></select></label>
    {frequency === "weekdays" && <WeekdayChoices />}
    <HabitRecordingFields frequency={frequency} />
    {(frequency === "weekly" || frequency === "monthly") && <ContextHelp label="Como funciona">Registre a quantidade em cada data. O app soma o período; dias sem registro não são tratados como falha. A semana segue suas preferências. Períodos parciais e pausas não reduzem a meta automaticamente.</ContextHelp>}
    <button className="button primary" disabled={pending}>{pending ? "Criando…" : "Criar hábito"}</button><Feedback state={state} />
  </form>;
}
export function HabitCheck({ habit, date, future, period }: { period?: { startsOn: string; endsOn: string; total: string; completed: boolean }; habit: { recordingMode?: HabitRecordingMode | null; id: string; name: string; target: string; unit: string; quantity: string; version: number; completed: boolean; frequency?: HabitFrequency }; date: string; future: boolean }) {
  const [state, action, pending] = useActionState(habitLogAction, initialState);
  const grouped = habit.frequency === "weekly" || habit.frequency === "monthly";
  const periodLabel = habit.frequency === "weekly" ? "semana" : "mês";
  const completed = grouped && period ? period.completed : habit.completed;
  const check = habitRecordingMode(habit) === "check", checked = Number(habit.quantity) > 0;
  return <article className="habit-row"><div className="habit-heading"><h3>{habit.name}</h3><span className="outline-label">{completed ? grouped ? "Meta do período atingida" : "Concluído" : check && !grouped ? "Pendente" : `Meta: ${Number(habit.target)} ${habit.unit}${grouped ? ` / ${periodLabel}` : ""}`}</span></div>{grouped && period && <div className="habit-period-summary"><strong>{period.total} / {Number(habit.target)} {habit.unit} {periodLabel === "semana" ? "na semana" : "no mês"}</strong><progress value={Math.min(Number(period.total), Number(habit.target))} max={Number(habit.target)} aria-label={`Progresso ${habit.name} no período`} /><span>{period.startsOn.split("-").reverse().join("/")} a {period.endsOn.split("-").reverse().join("/")} · Até esta data</span></div>}<form action={action} className="habit-record"><input type="hidden" name="id" value={habit.id} /><input type="hidden" name="date" value={date} /><input type="hidden" name="expectedVersion" value={habit.version} />{check ? <><input type="hidden" name="quantity" value={checked ? "0" : "1"} /><button type="submit" role="checkbox" aria-checked={checked} aria-label={`${checked ? "Desmarcar" : "Marcar"} ${habit.name}`} className={`habit-check-button ${checked ? "is-checked" : ""}`} disabled={pending || future}><span className="habit-check-mark">{checked && <Check size={20} aria-hidden="true" />}</span><span>{checked ? "Feito" : "Marcar como feito"}</span></button></> : <><label>{grouped ? "Quantidade nesta data" : "Quantidade"} ({habit.unit})<input name="quantity" defaultValue={String(Number(habit.quantity))} inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,6})?" disabled={future} /></label><button className="button quiet" disabled={pending || future}>{pending ? "Salvando…" : "Registrar"}</button></>}</form><Feedback state={state} /></article>;
}
export function ArchiveHabitButton({ id, version }: { id: string; version: number }) {
  const [state, action, pending] = useActionState(archiveHabitAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><button className="button quiet" disabled={pending}>Arquivar hábito</button><Feedback state={state} /></form>;
}
