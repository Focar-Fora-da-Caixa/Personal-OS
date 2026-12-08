"use client";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import type { ActionState } from "@/features/daily/domain";
import { initialState } from "@/features/daily/domain";
import { useHydrated } from "./use-hydrated";
import { useUnsavedChanges } from "./use-unsaved-changes";

// Preserve drafts on validation/conflict responses; private text stays in memory.
type SavedState = ActionState & { id?: string };
export function useVersionedForm<D>(initial: D, initialVersion: number, save: (previous: SavedState, data: FormData) => Promise<SavedState>, options?: { resetOnSuccess?: boolean; syncOnVersionChange?: boolean }) {
  const hydrated = useHydrated();
  const [draft, setDraft] = useState(initial), [version, setVersion] = useState(initialVersion);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [seenVersion, setSeenVersion] = useState(initialVersion);
  // Other editors on the page may refresh this record. Reconcile clean forms,
  // but preserve dirty drafts with their old version so saving reports a conflict.
  if (options?.syncOnVersionChange && seenVersion !== initialVersion) {
    setSeenVersion(initialVersion);
    if (JSON.stringify(draft) === baseline) {
      setDraft(initial); setBaseline(JSON.stringify(initial)); setVersion(initialVersion);
    }
  }
  const [state, action, pending] = useActionState<SavedState, FormData>(async (previous, data) => {
    const snapshot = JSON.stringify(draft), result = await save(previous, data);
    if (result.status === "success") {
      if (options?.resetOnSuccess) { setDraft(initial); setBaseline(JSON.stringify(initial)); setVersion(initialVersion); }
      else { setBaseline(snapshot); setVersion(Number(data.get("expectedVersion")) + 1); }
    }
    return result;
  }, initialState);
  useUnsavedChanges(!pending && JSON.stringify(draft) !== baseline);
  // Composite controlled editors can opt out of native form auto-reset.
  // Otherwise a failed action may reset checkboxes while their draft stays set.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null;
    if (submitter?.name) data.append(submitter.name, submitter.value);
    startTransition(() => action(data));
  }
  return { submit, draft, setDraft, version, state, action, pending, disabled: pending || !hydrated };
}
