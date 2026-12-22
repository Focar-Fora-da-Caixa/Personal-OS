"use client";
import { ActionGroup } from "@/components/ui/action-group";

import { ActionButton } from "@/components/ui/action-button";

import { useActionState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { initialState } from "@/features/daily/domain";
import { applyFlowAction, flowAction, flowStateAction } from "../actions";
import type { FlowBlock } from "../domain";
import type { flowOptions } from "../repository";
export function FlowEditor({ target, date, version: initialVersion, blocks, options, tasks }: { target: "day" | "template"; date: string; version: number; blocks: FlowBlock[]; options: Awaited<ReturnType<typeof flowOptions>>; tasks: { id: string; title: string }[] }) {
  const { draft, setDraft, version, state, action, submit, disabled, pending } = useVersionedForm(blocks, initialVersion, flowAction, { syncOnVersionChange: true });
  function patch(id: string, values: Partial<FlowBlock>) { setDraft(draft.map(block => block.id === id ? { ...block, ...values } : block)); }
  function move(index: number, offset: number) { const next = [...draft]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; setDraft(next); }
  function add() { setDraft([...draft, { id: crypto.randomUUID(), title: "", time: null, scope: "none", scopeId: null, habitIds: [], taskIds: [], action: "none", state: "todo" }]); }
  return <form action={action} onSubmit={submit} className="entry-form flow-editor"><input type="hidden" name="target" value={target} /><input type="hidden" name="date" value={date} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="blocks" value={JSON.stringify(draft)} />
    {draft.map((block, index) => <fieldset className="flow-edit-block" key={block.id} disabled={disabled}><legend>Momento {index + 1}</legend><div className="flow-edit-actions"><button type="button" className="button quiet" aria-label={`Subir momento ${index + 1}`} disabled={disabled || index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button><button type="button" className="button quiet" aria-label={`Descer momento ${index + 1}`} disabled={disabled || index === draft.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button><button type="button" className="button quiet" aria-label={`Remover momento ${index + 1}`} onClick={() => setDraft(draft.filter(row => row.id !== block.id))}><Trash2 size={16} /></button></div>
      <div className="field-pair"><label>Nome do momento<input value={block.title} onChange={e => patch(block.id, { title: e.target.value })} required maxLength={100} placeholder="Devocional, Guitarra, Foco…" /></label><label>Horário (opcional)<input type="time" value={block.time ?? ""} onChange={e => patch(block.id, { time: e.target.value || null })} /></label></div>
      <label>Reunir tarefas de<select value={block.scope === "none" ? "" : `${block.scope}:${block.scopeId}`} onChange={e => { const [scope, scopeId] = e.target.value.split(":"); patch(block.id, { scope: (scope || "none") as FlowBlock["scope"], scopeId: scopeId || null }); }}><option value="">Nenhum foco específico</option>{block.scope !== "none" && !options[block.scope === "project" ? "projects" : "areas"].some(row => row.id === block.scopeId) && <option value={`${block.scope}:${block.scopeId}`}>Foco arquivado · escolha outro</option>}<optgroup label="Projetos">{options.projects.map(row => <option key={row.id} value={`project:${row.id}`}>{row.name}</option>)}</optgroup><optgroup label="Áreas">{options.areas.map(row => <option key={row.id} value={`area:${row.id}`}>{row.name}</option>)}</optgroup></select></label>
      <details className="disclosure"><summary>Hábitos{block.habitIds.length ? ` · ${block.habitIds.length}` : ""}</summary>{[...options.habits, ...block.habitIds.filter(id => !options.habits.some(row => row.id === id)).map(id => ({ id, name: "Hábito arquivado · desmarque para salvar" }))].map(row => <label className="check-option" key={row.id}><input type="checkbox" checked={block.habitIds.includes(row.id)} onChange={e => patch(block.id, { habitIds: e.target.checked ? [...block.habitIds, row.id] : block.habitIds.filter(id => id !== row.id) })} />{row.name}</label>)}</details>
      {target === "day" && <details className="disclosure"><summary>Tarefas específicas deste dia{block.taskIds.length ? ` · ${block.taskIds.length}` : ""}</summary>{[...tasks, ...block.taskIds.filter(id => !tasks.some(row => row.id === id)).map(id => ({ id, title: "Tarefa fora deste dia · desmarque para salvar" }))].map(row => <label className="check-option" key={row.id}><input type="checkbox" checked={block.taskIds.includes(row.id)} onChange={e => patch(block.id, { taskIds: e.target.checked ? [...block.taskIds, row.id] : block.taskIds.filter(id => id !== row.id) })} />{row.title}</label>)}</details>}
      <label>Atalho ao abrir<select value={block.action} onChange={e => patch(block.id, { action: e.target.value as FlowBlock["action"] })}><option value="none">Sem atalho</option><option value="inbox">Revisar o Inbox</option><option value="tomorrow">Organizar o dia seguinte</option></select></label>
    </fieldset>)}
    <ActionGroup><button type="button" className="button quiet" onClick={add} disabled={disabled || draft.length >= 16}><Plus size={17} />Adicionar momento</button><button className="button primary" disabled={disabled}>{pending ? "Salvando…" : "Salvar roteiro"}</button></ActionGroup>{state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}
  </form>;
}
export function ApplyFlow({ date, templateVersion }: { date: string; templateVersion: number }) {
  const [state, action, pending] = useActionState(applyFlowAction, initialState);
  return <form action={action}><input type="hidden" name="date" value={date} /><input type="hidden" name="templateVersion" value={templateVersion} /><input type="hidden" name="expectedVersion" value="0" /><button className="button primary" disabled={pending}>{pending ? "Preparando…" : "Usar meu roteiro neste dia"}</button>{state.message && <p role={state.status === "error" ? "alert" : "status"}>{state.message}</p>}</form>;
}
export function FlowState({ id, version, block, future }: { id: string; version: number; block: FlowBlock; future: boolean }) {
  const [state, action, pending] = useActionState(flowStateAction, initialState);
  return <form action={action} className="flow-state"><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="blockId" value={block.id} />{block.state === "todo" ? <><button className="button quiet" name="state" value="done" disabled={pending || future}>Encerrar bloco</button><ActionButton  type="submit" name="state" value="skipped" disabled={pending || future}>Pular</ActionButton></> : <ActionButton  type="submit" name="state" value="todo" disabled={pending || future}>Reabrir bloco</ActionButton>}{state.status === "error" && <p role="alert">{state.message}</p>}</form>;
}
