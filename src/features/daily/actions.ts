"use server";

import { captureInput, habitInput, habitLogInput, planInput, taskInput, type ActionState } from "./domain";
import { archiveHabit, captureTask, createHabit, recordHabit, savePlan, updateTask } from "./repository";
import { z } from "zod";

import { dailyContext } from "./context";

import { mutate } from "@/lib/server-action";

export async function captureAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await captureTask(ctx.db, ctx.userId, captureInput.parse(Object.fromEntries(form))); }, "Tarefa adicionada.");
}
export async function taskAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await updateTask(ctx.db, ctx.userId, taskInput.parse(Object.fromEntries(form))); }, "Tarefa atualizada.");
}
export async function planAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await savePlan(ctx.db, ctx.userId, ctx.timezone, planInput.parse(Object.fromEntries(form))); }, "Planejamento salvo.");
}
export async function createHabitAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => {
    const input = habitInput.parse({ ...Object.fromEntries(form), weekdays: form.getAll("weekdays") });
    await createHabit(ctx.db, ctx.userId, ctx.timezone, ctx.today, { ...input, weekStartsOn: ctx.weekStartsOn });
  }, "Hábito criado.");
}
export async function habitLogAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await recordHabit(ctx.db, ctx.userId, ctx.today, habitLogInput.parse(Object.fromEntries(form))); }, "Registro salvo.");
}
export async function archiveHabitAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => {
    const input = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive() }).parse(Object.fromEntries(form));
    await archiveHabit(ctx.db, ctx.userId, input.id, input.expectedVersion);
  }, "Hábito arquivado. O histórico foi preservado.");
}
