"use client";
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
  return <><button type="button" className="button quiet removal-trigger" onClick={() => dialog.current?.showModal()} aria-label={`Remover ${title}`}><Trash2 size={16} aria-hidden="true" />Remover</button>
    <dialog ref={dialog} className="removal-dialog" aria-labelledby={heading} aria-describedby={description} onCancel={event => { if (pending) event.preventDefault(); }}>
      <h2 id={heading}>Remover {title}?</h2><p id={description}>{removalInfo[kind].impact} A exclusão é definitiva.</p>
      <form action={action} className="entry-form"><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} /><input type="hidden" name="token" value={token} />
        <label className="removal-confirm"><input type="checkbox" name="confirm" value="yes" required disabled={pending} />Entendo e quero remover este registro.</label>
        {state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}
        <ActionGroup><button type="button" className="button quiet" disabled={pending} onClick={() => dialog.current?.close()}>Cancelar</button><ActionButton type="submit" variant="danger" disabled={pending}>{pending ? "Removendo…" : "Remover definitivamente"}</ActionButton></ActionGroup>
      </form>
    </dialog></>;
}
