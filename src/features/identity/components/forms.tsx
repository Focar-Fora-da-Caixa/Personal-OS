"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Textarea, Select, Checkbox } from "@/components/ui/form-controls";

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
  return <Form action={action} onSubmit={submit}><input type="hidden" name="id" value={trait?.id ?? ""} /><input type="hidden" name="expectedVersion" value={version} />
    <Field>Quem quero ser<Input name="name" placeholder="Disciplinado, presente, criativo…" value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} maxLength={100} required disabled={disabled} /></Field>
    <Field>Como demonstro isso<Textarea name="practice" placeholder="Reservo um momento de atenção para o que importa." value={draft.practice} onChange={e => setDraft({ ...draft, practice: e.target.value })} rows={3} maxLength={2000} required disabled={disabled} /></Field>
    <Field>Valor que sustenta esta qualidade<Select name="valueId" value={draft.valueId} onChange={e => setDraft({ ...draft, valueId: e.target.value })} disabled={disabled}><option value="">Sem vínculo</option>{data.values.map(value => <option key={value.id} value={value.id}>{value.name}</option>)}</Select></Field>
    <fieldset className="check-list" disabled={disabled}><legend>Para quais objetivos?</legend>{data.goals.map(goal => <Field layout="choice" className="check-option" key={goal.id}><Checkbox name="goalIds" value={goal.id} checked={draft.goalIds.includes(goal.id)} onChange={() => toggle("goalIds", goal.id)} />{goal.title}</Field>)}{draft.goalIds.filter(id => !visibleGoals.has(id)).map(id => <input key={id} type="hidden" name="goalIds" value={id} />)}{!data.goals.length && <p className="panel-copy list-empty">Suas metas aparecerão aqui.</p>}</fieldset>
    <fieldset className="check-list" disabled={disabled}><legend>Quais hábitos colocam isso em prática?</legend>{data.habits.map(habit => <Field layout="choice" className="check-option" key={habit.id}><Checkbox name="habitIds" value={habit.id} checked={draft.habitIds.includes(habit.id)} onChange={() => toggle("habitIds", habit.id)} />{habit.name}</Field>)}{draft.habitIds.filter(id => !visibleHabits.has(id)).map(id => <input key={id} type="hidden" name="habitIds" value={id} />)}{!data.habits.length && <p className="panel-copy list-empty">Seus hábitos aparecerão aqui.</p>}</fieldset>
    <ActionButton variant="primary" type="submit" disabled={disabled}>{pending ? "Salvando…" : trait ? "Salvar qualidade" : "Adicionar qualidade"}</ActionButton>{state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
  </Form>;
}
export function ValueForm({ value }: { value: typeof personalValues.$inferSelect }) {
  const { draft, setDraft, version, state, action, submit, disabled } = useVersionedForm({ name: value.name, definition: value.definition }, value.version, valueAction, { syncOnVersionChange: true });
  return <Form action={action} onSubmit={submit}><input type="hidden" name="id" value={value.id} /><input type="hidden" name="expectedVersion" value={version} /><Field>Valor<Input name="name" required maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} disabled={disabled} /></Field><Field>O que significa para mim<Textarea name="definition" required rows={3} maxLength={2000} value={draft.definition} onChange={e => setDraft({ ...draft, definition: e.target.value })} disabled={disabled} /></Field><ActionButton type="submit" disabled={disabled}>Salvar valor</ActionButton>{state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}</Form>;
}

export function TraitCreator({ data, defaultGoal }: { data: Data; defaultGoal?: string }) {
  const [open, setOpen] = useState(!data.traits.length || !!defaultGoal);
  return <details className="disclosure" open={open} onToggle={event => setOpen(event.currentTarget.open)}><summary>Adicionar qualidade</summary><TraitForm data={data} defaultGoal={defaultGoal} /></details>;
}
