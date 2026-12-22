"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Field, Select } from "@/components/ui/form-controls";


import { useActionState, useState } from "react";
import { ArrowRight } from "lucide-react";
import { initialState } from "../domain";
import { taskAction } from "../actions";
import type { TaskView } from "./forms";

export function TaskMoveForm({ task }: { task: TaskView }) {
  const [state, action, pending] = useActionState(taskAction, initialState);
  const [target, setTarget] = useState(task.status);
  return <form action={action} className="board-move">
    <input type="hidden" name="id" value={task.id} /><input type="hidden" name="expectedVersion" value={task.version} />
    <input type="hidden" name="title" value={task.title} /><input type="hidden" name="description" value={task.description ?? ""} />
    <input type="hidden" name="scheduledDate" value={task.scheduledDate ?? ""} />
    <Field> Mover para<Select name="status" aria-label={`Status de ${task.title}`} value={target} onChange={event => setTarget(event.target.value as TaskView["status"])} disabled={pending}>
      {!task.scheduledDate && <option value="inbox">Inbox</option>}<option value="todo">A fazer</option><option value="in_progress">Em andamento</option><option value="done">Concluída</option><option value="canceled">Cancelada</option>
    </Select></Field>
    <ActionButton type="submit" aria-label={`Mover ${task.title}`} disabled={pending || target === task.status}>{pending ? "Movendo…" : "Mover"}<ArrowRight size={14} aria-hidden="true" /></ActionButton>
    {state.message && <FormMessage tone={state.status === "error" ? "error" : "success"} role="status">{state.message}</FormMessage>}
  </form>;
}
