"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Field, Input, Select, Textarea, Checkbox } from "@/components/ui/form-controls";

import { ActionGroup } from "@/components/ui/action-group";

import { useActionState, useEffect, useState } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { useRouter } from "next/navigation";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { reviewTypeSchema, reviewTypeInfo } from "@/features/reviews/domain";
import { ContextHelp } from "@/components/ui/context-help";
import { initialState } from "@/features/daily/domain";
import type { journalOptions, readJournal } from "../repository";
import { journalKinds, journalLabels } from "../domain";
import { archiveJournalAction, saveJournalAction } from "../actions";

type Options = Awaited<ReturnType<typeof journalOptions>>;
function reviewLabel(type: string) { const parsed = reviewTypeSchema.safeParse(type); return parsed.success ? reviewTypeInfo[parsed.data].label : "Revisão"; }
type Value = NonNullable<Awaited<ReturnType<typeof readJournal>>>;
export function JournalForm({ value, date, options, initialLinks = {} }: { value?: Value; date: string; options: Options; initialLinks?: { goal?: string; project?: string; review?: string } }) {
  const router = useRouter(), hydrated = useHydrated();
  const [draft, setDraft] = useState(() => ({ date: value?.entry.date ?? date, title: value?.entry.title ?? "", body: value?.entry.body ?? "", kind: value?.entry.kind ?? "journal", areaId: value?.entry.areaId ?? "", goalIds: value?.goalIds ?? (options.goals.some(row => row.id === initialLinks.goal) ? [initialLinks.goal!] : []), projectIds: value?.projectIds ?? (options.projects.some(row => row.id === initialLinks.project) ? [initialLinks.project!] : []), reviewIds: value?.reviewIds ?? (options.reviews.some(row => row.id === initialLinks.review) ? [initialLinks.review!] : []) }));
  const [baseline, setBaseline] = useState(() => JSON.stringify(draft)), [version, setVersion] = useState(value?.entry.version ?? 0);
  const [state, action, pending] = useActionState<Awaited<ReturnType<typeof saveJournalAction>>, FormData>(async (previous: Awaited<ReturnType<typeof saveJournalAction>>, data: FormData) => {
    const snapshot = JSON.stringify(draft), result = await saveJournalAction(previous, data);
    if (result.status === "success") { setBaseline(snapshot); setVersion(Number(data.get("expectedVersion")) + 1); }
    return result;
  }, initialState);
  useEffect(() => { if (!value && state.status === "success" && state.id) router.replace(`/journal/${state.id}`); }, [state, value, router]);
  useUnsavedChanges(!pending && JSON.stringify(draft) !== baseline);
  function toggle(key: "goalIds" | "projectIds" | "reviewIds", id: string, checked: boolean) { setDraft(previous => ({ ...previous, [key]: checked ? [...previous[key], id] : previous[key].filter(value => value !== id) })); }
  return <form action={action} className="journal-form"><input type="hidden" name="id" value={value?.entry.id ?? ""} /><input type="hidden" name="expectedVersion" value={version} />
    <fieldset disabled={pending || !hydrated} className="journal-editor"><div className="field-pair"><Field>Data<Input aria-label="Data do registro" type="date" name="date" value={draft.date} onChange={event => setDraft({ ...draft, date: event.target.value })} required /></Field><Field>Tipo<Select aria-label="Tipo do registro" name="kind" value={draft.kind} onChange={event => setDraft({ ...draft, kind: event.target.value as typeof draft.kind })}>{journalKinds.map(kind => <option key={kind} value={kind}>{journalLabels[kind]}</option>)}</Select></Field></div>
    <Field>Título<Input name="title" value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} maxLength={240} placeholder="Opcional" /></Field>
    <Field>Seu registro<Textarea aria-label="Seu registro" name="body" value={draft.body} onChange={event => setDraft({ ...draft, body: event.target.value })} required maxLength={100000} rows={14} placeholder="O que você quer guardar deste dia?" /></Field>
    <details className="journal-links"><summary>Área e vínculos</summary><Field>Área da vida<Select aria-label="Área do registro" name="areaId" value={draft.areaId} onChange={event => setDraft({ ...draft, areaId: event.target.value })}><option value="">Sem área</option>{options.areas.map(area => <option key={area.id} value={area.id}>{area.name}{area.archivedAt ? " (arquivada)" : ""}</option>)}</Select></Field>
      {([ ["goalIds", "Metas", options.goals.map(row => ({ id: row.id, label: row.title + (row.archivedAt ? " (arquivada)" : "") }))], ["projectIds", "Projetos", options.projects.map(row => ({ id: row.id, label: row.title + (row.archivedAt ? " (arquivado)" : "") }))], ["reviewIds", "Revisões", options.reviews.map(row => ({ id: row.id, label: `${row.startsOn.split("-").reverse().join("/")} a ${row.endsOn.split("-").reverse().join("/")} · ${reviewLabel(row.type)}` }))] ] as const).map(([key, label, rows]) => <fieldset className="journal-link-group" key={key}><legend>{label}</legend>{rows.length ? rows.map(row => <Field layout="choice" className="checkbox-label" key={row.id}><Checkbox name={key} value={row.id} checked={draft[key].includes(row.id)} onChange={event => toggle(key, row.id, event.target.checked)} />{row.label}</Field>) : <p className="muted">Nenhum registro disponível.</p>}</fieldset>)}
    </details></fieldset>
    <ActionGroup><ActionButton variant="primary" type="submit" disabled={pending || !hydrated}>{pending ? "Salvando…" : "Salvar registro"}</ActionButton><ContextHelp label="Privacidade do diário">O registro fica na sua conta. O texto digitado não é salvo no armazenamento do navegador. Salve antes de sair; alterações não salvas geram um aviso.</ContextHelp></ActionGroup>
    {state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}
  </form>;
}
export function JournalArchiveButton({ id, version, archived }: { id: string; version: number; archived: boolean }) {
  const [state, action, pending] = useActionState(archiveJournalAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="operation" value={archived ? "restore" : "archive"} /><ActionButton type="submit" disabled={pending}>{archived ? "Restaurar registro" : "Arquivar registro"}</ActionButton>{state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}</form>;
}
