"use server";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { saveTrait, saveValue } from "./repository";
import { traitInput, valueInput } from "./domain";
export async function traitAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveTrait(db, userId, traitInput.parse({ ...Object.fromEntries(form), goalIds: form.getAll("goalIds"), habitIds: form.getAll("habitIds") })); }, "Qualidade salva.");
}
export async function valueAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveValue(db, userId, valueInput.parse(Object.fromEntries(form))); }, "Valor salvo.");
}
