"use client";
import { useActionState, useState } from "react";
import type { ActionState } from "@/features/daily/domain";
import { initialState } from "@/features/daily/domain";
import { useHydrated } from "./use-hydrated";
import { useUnsavedChanges } from "./use-unsaved-changes";

// Preserve drafts on validation/conflict responses; private text stays in memory.
type SavedState = ActionState & { id?: string };
export function useVersionedForm<D>(initial: D, initialVersion: number, save: (previous: SavedState, data: FormData) => Promise<SavedState>) {
  const hydrated = useHydrated();
  const [draft, setDraft] = useState(initial), [version, setVersion] = useState(initialVersion);
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [state, action, pending] = useActionState<SavedState, FormData>(async (previous, data) => {
    const snapshot = JSON.stringify(draft), result = await save(previous, data);
    if (result.status === "success") { setBaseline(snapshot); setVersion(Number(data.get("expectedVersion")) + 1); }
    return result;
  }, initialState);
  useUnsavedChanges(!pending && JSON.stringify(draft) !== baseline);
  return { draft, setDraft, version, state, action, pending, disabled: pending || !hydrated };
}
