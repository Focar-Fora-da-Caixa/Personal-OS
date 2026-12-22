"use client";
import { FormMessage } from "@/components/ui/form-message";

import { Form, Field, Checkbox } from "@/components/ui/form-controls";

import { Dialog } from "@/components/ui/dialog";

import { ActionButton } from "@/components/ui/action-button";
import { ActionGroup } from "@/components/ui/action-group";

import { useActionState, useId, useRef } from "react";
import { Trash2 } from "lucide-react";
import { initialState, type ActionState } from "@/features/daily/domain";
import { removalInfo, type RemovalKind } from "./domain";
import { removeRecordAction } from "./actions";

export function RemoveRecordForm({ kind, id, title, token }: { kind: RemovalKind; id: string; title: string; token: string }) {
  const dialog = useRef<HTMLDialogElement>(null), heading = useId(), description = useId();
  const [state, action, pending] = useActionState(async (previous: ActionState, form: FormData) => {
    const result = await removeRecordAction(previous, form);
    if (result.status === "success") dialog.current?.close();
    return result;
  }, initialState);
  return <><ActionButton type="button" className="removal-trigger" onClick={() => dialog.current?.showModal()} aria-label={`Remover ${title}`}><Trash2 size={16} aria-hidden="true" />Remover</ActionButton>
    <Dialog ref={dialog} className="removal-dialog" aria-labelledby={heading} aria-describedby={description} onCancel={event => { if (pending) event.preventDefault(); }}>
      <h2 id={heading}>Remover {title}?</h2><p id={description}>{removalInfo[kind].impact} A exclusão é definitiva.</p>
      <Form action={action}><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><input type="hidden" name="token" value={token} />
        <Field layout="choice" className="removal-confirm"><Checkbox name="confirm" value="yes" required disabled={pending} />Entendo e quero remover este registro.</Field>
        {state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}
        <ActionGroup><ActionButton type="button" disabled={pending} onClick={() => dialog.current?.close()}>Cancelar</ActionButton><ActionButton type="submit" variant="danger" disabled={pending}>{pending ? "Removendo…" : "Remover definitivamente"}</ActionButton></ActionGroup>
      </Form>
    </Dialog></>;
}
