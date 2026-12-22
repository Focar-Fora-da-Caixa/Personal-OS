"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Textarea, Select } from "@/components/ui/form-controls";

import { HabitRecordingFields } from "@/features/daily/components/recording-fields";
import { habitRecordingMode } from "@/features/daily/habit-recording";
import { ContextHelp } from "@/components/ui/context-help";

import type { taskRecurrenceRules } from "@/lib/db/schema";
import type { HabitFrequency } from "@/features/daily/habit-period";
import { useActionState, useState } from "react";
import { WeekdayChoices } from "@/components/forms/weekday-choices";
import { initialState } from "@/features/daily/domain";
import { Feedback, type Options } from "@/features/planning/components/forms";
import { cancelScheduleAction, changeScheduleAction, createRecurrenceAction, editRecurrenceAction, generateRecurrencesAction, pauseHabitAction, resumeHabitAction, toggleRecurrenceAction } from "../actions";

export function RecurrenceForm({ options, today, rule }: { options: Options; today: string; rule?: typeof taskRecurrenceRules.$inferSelect }) {
  const [state, action, pending] = useActionState(rule ? editRecurrenceAction : createRecurrenceAction, initialState);
  const [frequency, setFrequency] = useState(rule?.frequency ?? "daily");
  return <Form action={action} aria-label={rule ? `Modelo ${rule.title}` : "Nova série"}>
    {rule && <><input type="hidden" name="id" value={rule.id} /><input type="hidden" name="expectedVersion" value={rule.version} /></>}
    <Field>Título da série<Input name="title" required maxLength={240} defaultValue={rule?.title ?? ""} /></Field>
    <Field>Descrição das ocorrências<Textarea name="description" rows={3} maxLength={20000} defaultValue={rule?.description ?? ""} /></Field>
    <div className="field-pair"><Field>Área da série<Select name="areaId" defaultValue={rule?.areaId ?? ""}><option value="">Usar área do projeto, se houver</option>{options.areas.filter(area => !area.archivedAt || area.id === rule?.areaId).map(area => <option key={area.id} value={area.id}>{area.name}{area.archivedAt ? " (arquivada)" : ""}</option>)}</Select></Field><Field>Projeto da série<Select name="projectId" defaultValue={rule?.projectId ?? ""}><option value="">Sem projeto</option>{options.projects.filter(project => !project.archivedAt || project.id === rule?.projectId).map(project => <option key={project.id} value={project.id}>{project.title}{project.archivedAt ? " (arquivado)" : ""}</option>)}</Select></Field></div>
    <div className="field-pair"><Field>Frequência da série<Select name="frequency" value={frequency} onChange={event => setFrequency(event.target.value as typeof frequency)}><option value="daily">A cada N dias</option><option value="weekdays">Dias específicos, a cada N semanas</option><option value="monthly">Dia do mês, a cada N meses</option></Select></Field><Field>Intervalo em {frequency === "daily" ? "dias" : frequency === "weekdays" ? "semanas" : "meses"}<Input type="number" name="interval" min={1} max={365} defaultValue={rule?.interval ?? 1} required /></Field></div>
    {frequency === "weekdays" && <WeekdayChoices selected={rule?.weekdays} />}
    {frequency === "monthly" ? <Field>Dia do mês<Input name="monthDay" type="number" min={1} max={31} defaultValue={rule?.monthDay ?? 1} required /></Field> : <input type="hidden" name="monthDay" value={rule?.monthDay ?? 1} />}
    {frequency === "monthly" && <ContextHelp label="Como funciona">Se o dia não existir no mês, a ocorrência é pulada.</ContextHelp>}
    <div className="field-pair">{rule ? <div className="recurrence-anchor"><span>Primeira data original</span><strong>{rule.startsOn.split("-").reverse().join("/")}</strong></div> : <Field>Primeira data<Input name="startsOn" type="date" defaultValue={today} min={today} max="2199-12-31" required /></Field>}<Field>Última data (opcional)<Input name="endsOn" type="date" defaultValue={rule?.endsOn ?? ""} min={rule?.startsOn ?? today} max="2199-12-31" /></Field></div>
    {rule && <ContextHelp label="Como funciona">A contagem dos intervalos parte da primeira data original. As tarefas já criadas mantêm texto, datas e vínculos, mesmo que estejam no futuro. Alterar o modelo não retoma uma geração pausada.</ContextHelp>}
    <ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : rule ? "Salvar modelo" : "Criar série recorrente"}</ActionButton><Feedback state={state} />
  </Form>;
}
export function RecurrenceToggle({ id, version, active }: { id: string; version: number; active: boolean }) {
  const [state, action, pending] = useActionState(toggleRecurrenceAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="active" value={active ? "no" : "yes"} /><ActionButton type="submit" disabled={pending}>{active ? "Pausar geração" : "Retomar geração"}</ActionButton><Feedback state={state} /></form>;
}
export function GenerateButton() {
  const [state, action, pending] = useActionState(generateRecurrencesAction, initialState);
  return <form action={action}><ActionButton type="submit" disabled={pending}>{pending ? "Atualizando…" : "Atualizar ocorrências"}</ActionButton><Feedback state={state} /></form>;
}
export function ScheduleForm({ id, version, tomorrow, current }: { id: string; version: number; tomorrow: string; current: { recordingMode?: "check" | "count" | null; frequency: HabitFrequency; weekdays: number[]; target: string; unit: string } }) {
  const [state, action, pending] = useActionState(changeScheduleAction, initialState);
  const [frequency, setFrequency] = useState(current.frequency);
  return <Form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><Field>Válida a partir de<Input name="effectiveFrom" type="date" defaultValue={tomorrow} min={tomorrow} max="2199-12-31" required /></Field><Field>Nova frequência<Select name="frequency" value={frequency} onChange={event => setFrequency(event.target.value as HabitFrequency)}><option value="daily">Todos os dias</option><option value="weekdays">Dias específicos</option><option value="weekly">Meta por semana</option><option value="monthly">Meta por mês</option></Select></Field>{frequency === "weekdays" && <WeekdayChoices selected={current.weekdays} />}<HabitRecordingFields editing frequency={frequency} mode={habitRecordingMode(current)} target={current.target} unit={current.unit} />{(frequency === "weekly" || frequency === "monthly") && <ContextHelp label="Como funciona">O progresso soma as execuções do período. Pausas não reduzem a meta. A semana segue suas preferências.</ContextHelp>}<ActionButton variant="primary" type="submit" disabled={pending}>Agendar nova regra</ActionButton><Feedback state={state} /></Form>;
}
export function CancelScheduleButton({ id, version }: { id: string; version: number }) {
  const [state, action, pending] = useActionState(cancelScheduleAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><ActionButton type="submit" disabled={pending}>Cancelar mudança agendada</ActionButton><Feedback state={state} /></form>;
}
export function PauseForm({ id, version, today }: { id: string; version: number; today: string }) {
  const [state, action, pending] = useActionState(pauseHabitAction, initialState);
  return <Form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><div className="field-pair"><Field>Início da pausa<Input name="startsOn" type="date" defaultValue={today} min={today} max="2199-12-31" required /></Field><Field>Último dia da pausa (opcional)<Input name="endsOn" type="date" min={today} max="2199-12-31" /></Field></div><Field>Motivo (opcional)<Input name="reason" maxLength={500} /></Field><ContextHelp label="Pausa do hábito">Sem data final, a pausa termina quando você retomar o hábito. Datas com execução registrada não podem ser pausadas.</ContextHelp><ActionButton variant="primary" type="submit" disabled={pending}>Salvar pausa</ActionButton><Feedback state={state} /></Form>;
}
export function ResumeHabitButton({ id, version, pauseId, future }: { id: string; version: number; pauseId: string; future: boolean }) {
  const [state, action, pending] = useActionState(resumeHabitAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="pauseId" value={pauseId} /><ActionButton type="submit" disabled={pending}>{future ? "Cancelar pausa futura" : "Retomar a partir de amanhã"}</ActionButton><Feedback state={state} /></form>;
}
