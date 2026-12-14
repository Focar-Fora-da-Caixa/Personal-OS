"use server";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { applyFlow, saveFlow, setFlowState } from "./repository";
import { flowApplyInput, flowSaveInput, flowStateInput } from "./domain";
export async function flowAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await saveFlow(ctx.db, ctx.userId, ctx.today, flowSaveInput.parse({ ...Object.fromEntries(form), blocks: JSON.parse(String(form.get("blocks"))) })); }, "Roteiro salvo.");
}
export async function applyFlowAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await applyFlow(ctx.db, ctx.userId, flowApplyInput.parse(Object.fromEntries(form))); }, "Roteiro aplicado a este dia.");
}
export async function flowStateAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await setFlowState(ctx.db, ctx.userId, ctx.today, flowStateInput.parse(Object.fromEntries(form))); }, "Bloco atualizado.");
}
