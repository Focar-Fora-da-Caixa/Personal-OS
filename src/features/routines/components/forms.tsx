"use client";
import type { HabitFrequency } from "@/features/daily/habit-period";
import { useActionState, useState } from "react";
import { WeekdayChoices } from "@/components/forms/weekday-choices";
import { initialState } from "@/features/daily/domain";
import { Feedback, type Options } from "@/features/planning/components/forms";
import { cancelScheduleAction, changeScheduleAction, createRecurrenceAction, generateRecurrencesAction, pauseHabitAction, resumeHabitAction, toggleRecurrenceAction } from "../actions";

export function RecurrenceForm({ options, today }: { options: Options; today: string }) {
  const [state, action, pending] = useActionState(createRecurrenceAction, initialState);
  const [frequency, setFrequency] = useState("daily");
  return <form action={action} className="entry-form"><label>Título da série<input name="title" required maxLength={240} /></label><label>Descrição das ocorrências<textarea name="description" rows={3} maxLength={20000} /></label><div className="field-pair"><label>Área da série<select name="areaId"><option value="">Usar área do projeto, se houver</option>{options.areas.filter(area => !area.archivedAt).map(area => <option key={area.id} value={area.id}>{area.name}</option>)}</select></label><label>Projeto da série<select name="projectId"><option value="">Sem projeto</option>{options.projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label></div><div className="field-pair"><label>Frequência da série<select name="frequency" value={frequency} onChange={event => setFrequency(event.target.value)}><option value="daily">A cada N dias</option><option value="weekdays">Dias específicos, a cada N semanas</option><option value="monthly">Dia do mês, a cada N meses</option></select></label><label>Intervalo em {frequency === "daily" ? "dias" : frequency === "weekdays" ? "semanas" : "meses"}<input type="number" name="interval" min={1} max={365} defaultValue={1} required /></label></div>{frequency === "weekdays" && <WeekdayChoices />}{frequency === "monthly" ? <label>Dia do mês<input name="monthDay" type="number" min={1} max={31} defaultValue={1} required /><span className="field-help">Usado na frequência mensal. Se o dia não existir no mês, a ocorrência é pulada.</span></label> : <input type="hidden" name="monthDay" value="1" />}<div className="field-pair"><label>Primeira data<input name="startsOn" type="date" defaultValue={today} min={today} max="2199-12-31" required /></label><label>Última data (opcional)<input name="endsOn" type="date" min={today} max="2199-12-31" /></label></div><button className="button primary" disabled={pending}>{pending ? "Criando…" : "Criar série recorrente"}</button><Feedback state={state} /></form>;
}
export function RecurrenceToggle({ id, version, active }: { id: string; version: number; active: boolean }) {
  const [state, action, pending] = useActionState(toggleRecurrenceAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="active" value={active ? "no" : "yes"} /><button className="button quiet" disabled={pending}>{active ? "Pausar geração" : "Retomar geração"}</button><Feedback state={state} /></form>;
}
export function GenerateButton() {
  const [state, action, pending] = useActionState(generateRecurrencesAction, initialState);
  return <form action={action}><button className="button quiet" disabled={pending}>{pending ? "Atualizando…" : "Atualizar ocorrências"}</button><Feedback state={state} /></form>;
}
export function ScheduleForm({ id, version, tomorrow, current }: { id: string; version: number; tomorrow: string; current: { frequency: HabitFrequency; weekdays: number[]; target: string; unit: string } }) {
  const [state, action, pending] = useActionState(changeScheduleAction, initialState);
  const [frequency, setFrequency] = useState(current.frequency);
  return <form action={action} className="entry-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><label>Válida a partir de<input name="effectiveFrom" type="date" defaultValue={tomorrow} min={tomorrow} max="2199-12-31" required /></label><label>Nova frequência<select name="frequency" value={frequency} onChange={event => setFrequency(event.target.value as HabitFrequency)}><option value="daily">Todos os dias</option><option value="weekdays">Dias específicos</option><option value="weekly">Meta por semana</option><option value="monthly">Meta por mês</option></select></label>{frequency === "weekdays" && <WeekdayChoices selected={current.weekdays} />}<div className="field-pair"><label>Nova meta por {frequency === "weekly" ? "semana" : frequency === "monthly" ? "mês" : "dia"}<input name="target" defaultValue={String(Number(current.target))} inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,6})?" /></label><label>Nova unidade<input name="unit" defaultValue={current.unit} required maxLength={40} /></label></div>{(frequency === "weekly" || frequency === "monthly") && <p className="field-help">O total é somado por período. Períodos parciais e pausas mantêm a meta escolhida. Novas regras semanais seguem o início da semana das suas preferências.</p>}<button className="button primary" disabled={pending}>Agendar nova regra</button><Feedback state={state} /></form>;
}
export function CancelScheduleButton({ id, version }: { id: string; version: number }) {
  const [state, action, pending] = useActionState(cancelScheduleAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><button className="button quiet" disabled={pending}>Cancelar mudança agendada</button><Feedback state={state} /></form>;
}
export function PauseForm({ id, version, today }: { id: string; version: number; today: string }) {
  const [state, action, pending] = useActionState(pauseHabitAction, initialState);
  return <form action={action} className="entry-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><div className="field-pair"><label>Início da pausa<input name="startsOn" type="date" defaultValue={today} min={today} max="2199-12-31" required /></label><label>Último dia da pausa (opcional)<input name="endsOn" type="date" min={today} max="2199-12-31" /></label></div><label>Motivo (opcional)<input name="reason" maxLength={500} /></label><p className="field-help">Sem data final, a pausa dura até você retomar. Períodos com registros já feitos não podem ser pausados.</p><button className="button primary" disabled={pending}>Salvar pausa</button><Feedback state={state} /></form>;
}
export function ResumeHabitButton({ id, version, pauseId, future }: { id: string; version: number; pauseId: string; future: boolean }) {
  const [state, action, pending] = useActionState(resumeHabitAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="pauseId" value={pauseId} /><button className="button quiet" disabled={pending}>{future ? "Cancelar pausa futura" : "Retomar a partir de amanhã"}</button><Feedback state={state} /></form>;
}
