"use client";
import { useState } from "react";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { traitAction, valueAction } from "../actions";
import type { readIdentity } from "../repository";
import type { identityTraits, personalValues } from "@/lib/db/schema";
type Data = Awaited<ReturnType<typeof readIdentity>>;
export function TraitForm({ data, trait, defaultGoal = "" }: { data: Data; trait?: typeof identityTraits.$inferSelect; defaultGoal?: string }) {
  const initial = { name: trait?.name ?? "", practice: trait?.practice ?? "", valueId: trait?.valueId ?? "", goalIds: trait ? data.goalLinks.filter(row => row.traitId === trait.id).map(row => row.goalId) : defaultGoal ? [defaultGoal] : [], habitIds: trait ? data.habitLinks.filter(row => row.traitId === trait.id).map(row => row.habitId) : [] };
  const { draft, setDraft, version, state, action, submit, disabled, pending } = useVersionedForm(initial, trait?.version ?? 0, traitAction, { resetOnSuccess: !trait, syncOnVersionChange: !!trait });
  function toggle(key: "goalIds" | "habitIds", id: string) { setDraft({ ...draft, [key]: draft[key].includes(id) ? draft[key].filter(value => value !== id) : [...draft[key], id] }); }
  // Preserve saved links to archived records; new choices show current records only.
  const visibleGoals = new Set(data.goals.map(row => row.id)), visibleHabits = new Set(data.habits.map(row => row.id));
  return <form action={action} onSubmit={submit} className="entry-form"><input type="hidden" name="id" value={trait?.id ?? ""} /><input type="hidden" name="expectedVersion" value={version} />
    <label>Quem quero ser<input name="name" placeholder="Disciplinado, presente, criativo…" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} maxLength={100} required disabled={disabled} /></label>
    <label>Como demonstro isso<textarea name="practice" placeholder="Reservo um momento de atenção para o que importa." value={draft.practice} onChange={e => setDraft({ ...draft, practice: e.target.value })} rows={3} maxLength={2000} required disabled={disabled} /></label>
    <label>Valor que sustenta esta qualidade<select name="valueId" value={draft.valueId} onChange={e => setDraft({ ...draft, valueId: e.target.value })} disabled={disabled}><option value="">Sem vínculo</option>{data.values.map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</select></label>
    <fieldset className="check-list" disabled={disabled}><legend>Para quais objetivos?</legend>{data.goals.map(goal => <label className="check-option" key={goal.id}><input type="checkbox" name="goalIds" value={goal.id} checked={draft.goalIds.includes(goal.id)} onChange={() => toggle("goalIds", goal.id)} />{goal.title}</label>)}{draft.goalIds.filter(id => !visibleGoals.has(id)).map(id => <input key={id} type="hidden" name="goalIds" value={id} />)}{!data.goals.length && <p className="panel-copy list-empty">Suas metas aparecerão aqui.</p>}</fieldset>
    <fieldset className="check-list" disabled={disabled}><legend>Quais hábitos colocam isso em prática?</legend>{data.habits.map(habit => <label className="check-option" key={habit.id}><input type="checkbox" name="habitIds" value={habit.id} checked={draft.habitIds.includes(habit.id)} onChange={() => toggle("habitIds", habit.id)} />{habit.name}</label>)}{draft.habitIds.filter(id => !visibleHabits.has(id)).map(id => <input key={id} type="hidden" name="habitIds" value={id} />)}{!data.habits.length && <p className="panel-copy list-empty">Seus hábitos aparecerão aqui.</p>}</fieldset>
    <button className="button primary" disabled={disabled}>{pending ? "Salvando…" : trait ? "Salvar qualidade" : "Adicionar qualidade"}</button>{state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
  </form>;
}
export function ValueForm({ value }: { value: typeof personalValues.$inferSelect }) {
  const { draft, setDraft, version, state, action, submit, disabled } = useVersionedForm({ name: value.name, definition: value.definition }, value.version, valueAction, { syncOnVersionChange: true });
  return <form action={action} onSubmit={submit} className="entry-form"><input type="hidden" name="id" value={value.id} /><input type="hidden" name="expectedVersion" value={version} /><label>Valor<input name="name" required maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} disabled={disabled} /></label><label>O que significa para mim<textarea name="definition" required rows={3} maxLength={2000} value={draft.definition} onChange={e => setDraft({ ...draft, definition: e.target.value })} disabled={disabled} /></label><button className="button quiet" disabled={disabled}>Salvar valor</button>{state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}</form>;
}

export function TraitCreator({ data, defaultGoal }: { data: Data; defaultGoal?: string }) {
  const [open, setOpen] = useState(!data.traits.length || !!defaultGoal);
  return <details className="disclosure" open={open} onToggle={event => setOpen(event.currentTarget.open)}><summary>Adicionar qualidade</summary><TraitForm data={data} defaultGoal={defaultGoal} /></details>;
}
