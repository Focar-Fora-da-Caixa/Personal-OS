"use server";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { areaInput, areaStateInput } from "./domain";
import { changeAreaState, saveArea } from "./repository";

export async function areaAction(_previous: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveArea(db, userId, areaInput.parse(Object.fromEntries(form))); }, "Área salva.");
}
export async function areaStateAction(_previous: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await changeAreaState(db, userId, areaStateInput.parse(Object.fromEntries(form))); }, "Organização das áreas atualizada.");
}
