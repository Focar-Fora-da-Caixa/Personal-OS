"use client";
import { ActionGroup } from "@/components/ui/action-group";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ContextHelp } from "@/components/ui/context-help";
import { initialState, type ActionState } from "@/features/daily/domain";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { useHydrated } from "@/hooks/use-hydrated";
import { saveResourceAction, saveSessionAction, saveSkillAction, skillStateAction } from "../actions";
import type { readSkill, readResource, readStudySession, skillOptions } from "../repository";

type Options = Awaited<ReturnType<typeof skillOptions>>;
type Skill = NonNullable<Awaited<ReturnType<typeof readSkill>>>;
function Status({ state }: { state: ActionState }) { return state.message ? <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p> : null; }
export function SkillForm({ value, options }: { value?: Skill; options: Options }) {
  const router = useRouter();
  const { draft, setDraft, version, state, action, pending, disabled } = useVersionedForm({ name: value?.skill.name ?? "", areaId: value?.skill.areaId ?? "", objective: value?.skill.objective ?? "", currentLevel: value?.skill.currentLevel ?? "", desiredLevel: value?.skill.desiredLevel ?? "", studyPlan: value?.skill.studyPlan ?? "", manualProgress: value?.skill.manualProgress ?? 0, goalIds: value?.goalIds ?? [], habitIds: value?.habitIds ?? [], projectIds: value?.projectIds ?? [] }, value?.skill.version ?? 0, saveSkillAction);
  useEffect(() => { if (!value && state.status === "success" && state.id) router.replace("/skills/" + state.id); }, [value, state, router]);
  function toggle(key: "goalIds" | "habitIds" | "projectIds", id: string, checked: boolean) { setDraft(previous => ({ ...previous, [key]: checked ? [...previous[key], id] : previous[key].filter(value => value !== id) })); }
  return <form action={action} className="skill-form"><input type="hidden" name="id" value={value?.skill.id ?? ""} /><input type="hidden" name="expectedVersion" value={version} /><fieldset disabled={disabled} className="skill-fields">
    <label>Habilidade<input aria-label="Habilidade" name="name" list="skill-suggestions" required maxLength={240} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
    <datalist id="skill-suggestions">{["Vendas", "Marketing", "Desenvolvimento de negócios", "Guitarra", "Composição e arranjo", "Desenvolvimento pessoal"].map(name => <option key={name} value={name} />)}</datalist>
    <label>Área da vida<select aria-label="Área da habilidade" name="areaId" required value={draft.areaId} onChange={event => setDraft({ ...draft, areaId: event.target.value })}><option value="">Escolha uma área</option>{options.areas.map(row => <option key={row.id} value={row.id}>{row.label}{row.archivedAt ? " (arquivada)" : ""}</option>)}</select></label>
    <label>O que quer alcançar<textarea aria-label="O que quer alcançar" name="objective" rows={3} maxLength={20000} value={draft.objective} onChange={event => setDraft({ ...draft, objective: event.target.value })} /></label>
    <div className="field-pair"><label>Nível atual<input name="currentLevel" maxLength={240} value={draft.currentLevel} onChange={event => setDraft({ ...draft, currentLevel: event.target.value })} /></label><label>Nível desejado<input name="desiredLevel" maxLength={240} value={draft.desiredLevel} onChange={event => setDraft({ ...draft, desiredLevel: event.target.value })} /></label></div>
    <label>Plano de estudo<textarea aria-label="Plano de estudo" name="studyPlan" rows={5} maxLength={20000} value={draft.studyPlan} onChange={event => setDraft({ ...draft, studyPlan: event.target.value })} /></label>
    <label>Progresso informado (%)<input aria-label="Progresso informado (%)" name="manualProgress" type="number" min={0} max={100} required value={draft.manualProgress} onChange={event => setDraft({ ...draft, manualProgress: Number(event.target.value) })} /></label>
    <details className="journal-links"><summary>Vincular metas, hábitos e projetos</summary>{([["goalIds", "Metas", options.goals], ["habitIds", "Hábitos", options.habits], ["projectIds", "Projetos", options.projects]] as const).map(([key, label, rows]) => <fieldset key={key} className="journal-link-group"><legend>{label}</legend>{rows.map(row => <label className="checkbox-label" key={row.id}><input type="checkbox" name={key} value={row.id} checked={draft[key].includes(row.id)} onChange={event => toggle(key, row.id, event.target.checked)} />{row.label}{row.archivedAt ? " (arquivado)" : ""}</label>)}</fieldset>)}</details>
    </fieldset><ActionGroup><button className="button primary" disabled={disabled}>{pending ? "Salvando…" : "Salvar habilidade"}</button><ContextHelp label="Progresso da habilidade">Você informa seu progresso de 0 a 100%. O tempo estudado é registrado separadamente e não determina seu domínio da habilidade.</ContextHelp></ActionGroup><Status state={state} /></form>;
}
export function StudySessionForm({ id, skillId, today, value }: { id: string; skillId: string; today: string; value?: NonNullable<Awaited<ReturnType<typeof readStudySession>>> }) {
  const router = useRouter();
  const { draft, setDraft, version, state, action, pending, disabled } = useVersionedForm({ date: value?.date ?? today, durationMinutes: String(value?.durationMinutes ?? 30), notes: value?.notes ?? "", learning: value?.learning ?? "" }, value?.version ?? 0, saveSessionAction);
  useEffect(() => { if (!value && state.status === "success") router.replace("/skills/" + skillId); }, [value, state, router, skillId]);
  return <form action={action} className="skill-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="skillId" value={skillId} /><input type="hidden" name="expectedVersion" value={version} /><fieldset className="skill-fields" disabled={disabled}><div className="field-pair"><label>Data do estudo<input aria-label="Data do estudo" name="date" type="date" required max={today} value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} /></label><label>Duração (minutos)<input aria-label="Duração (minutos)" name="durationMinutes" type="number" min={1} max={1440} required value={draft.durationMinutes} onChange={event => setDraft({ ...draft, durationMinutes: event.target.value })} /></label></div><label>Anotações<textarea aria-label="Anotações" name="notes" rows={5} maxLength={20000} value={draft.notes} onChange={event => setDraft({ ...draft, notes: event.target.value })} /></label><label>O que aprendeu<textarea aria-label="O que aprendeu" name="learning" rows={5} maxLength={20000} value={draft.learning} onChange={event => setDraft({ ...draft, learning: event.target.value })} /></label></fieldset><button className="button primary" disabled={disabled}>{pending ? "Salvando…" : "Salvar sessão"}</button><Status state={state} /></form>;
}
export function SkillResourceForm({ id, skillId, value }: { id: string; skillId: string; value?: NonNullable<Awaited<ReturnType<typeof readResource>>> }) {
  const router = useRouter();
  const { draft, setDraft, version, state, action, pending, disabled } = useVersionedForm({ label: value?.label ?? "", url: value?.url ?? "" }, value?.version ?? 0, saveResourceAction);
  useEffect(() => { if (!value && state.status === "success") router.replace("/skills/" + skillId); }, [value, state, router, skillId]);
  return <form action={action} className="skill-form"><input type="hidden" name="id" value={id} /><input type="hidden" name="skillId" value={skillId} /><input type="hidden" name="expectedVersion" value={version} /><fieldset className="skill-fields" disabled={disabled}><label>Nome do material<input name="label" required maxLength={240} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} /></label><label>Link do material<input name="url" type="url" required maxLength={2048} placeholder="https://" value={draft.url} onChange={event => setDraft({ ...draft, url: event.target.value })} /></label></fieldset><ActionGroup><button className="button primary" disabled={disabled}>{pending ? "Salvando…" : "Salvar material"}</button><ContextHelp label="Materiais de estudo">Guarde links HTTPS de cursos, livros e documentos. Arquivos do Google Drive mantêm as permissões originais; adicionar o link não concede acesso a outras pessoas.</ContextHelp></ActionGroup><Status state={state} /></form>;
}
export function SkillArchiveButton({ id, version, archived }: { id: string; version: number; archived: boolean }) {
  const hydrated = useHydrated(), [state, action, pending] = useActionState(skillStateAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="operation" value={archived ? "restore" : "archive"} /><button className="button quiet" disabled={pending || !hydrated}>{archived ? "Restaurar habilidade" : "Arquivar habilidade"}</button><Status state={state} /></form>;
}
