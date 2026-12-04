"use server";
import type { ActionState } from "@/features/daily/domain";
import { dailyContext } from "@/features/daily/context";
import { mutate } from "@/lib/server-action";
import { pauseEndInput, pauseInput, recurrenceEditInput, recurrenceInput, recurrenceToggleInput, scheduleInput, versionInput } from "./domain";
import { cancelPendingSchedule, changeHabitSchedule, createRecurrence, editRecurrence, materializeRecurrences, pauseHabit, resumeHabit, toggleRecurrence } from "./repository";

export async function createRecurrenceAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await createRecurrence(ctx.db, ctx.userId, ctx.timezone, ctx.weekStartsOn, recurrenceInput.parse({ ...Object.fromEntries(form), weekdays: form.getAll("weekdays") })); }, "Série criada. As ocorrências aparecem nas listas de tarefas.");
}
export async function toggleRecurrenceAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { const input = recurrenceToggleInput.parse(Object.fromEntries(form)); await toggleRecurrence(ctx.db, ctx.userId, input.id, input.expectedVersion, input.active === "yes"); }, "Geração atualizada. As tarefas já criadas foram preservadas.");
}
export async function generateRecurrencesAction() {
  const ctx = await dailyContext();
  return mutate(async () => { await materializeRecurrences(ctx.db, ctx.userId); }, "Ocorrências dos próximos 30 dias atualizadas.");
}
export async function changeScheduleAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await changeHabitSchedule(ctx.db, ctx.userId, ctx.timezone, ctx.today, scheduleInput.parse({ ...Object.fromEntries(form), weekdays: form.getAll("weekdays") }), ctx.weekStartsOn); }, "Nova regra agendada. O histórico anterior foi preservado.");
}
export async function cancelScheduleAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { const input = versionInput.parse(Object.fromEntries(form)); await cancelPendingSchedule(ctx.db, ctx.userId, input.id, input.expectedVersion, ctx.today); }, "Mudança futura cancelada. A regra anterior continua valendo.");
}
export async function pauseHabitAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await pauseHabit(ctx.db, ctx.userId, ctx.today, pauseInput.parse(Object.fromEntries(form))); }, "Pausa salva. O hábito não será cobrado nesse período.");
}
export async function resumeHabitAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { const input = pauseEndInput.parse(Object.fromEntries(form)); await resumeHabit(ctx.db, ctx.userId, input.id, input.expectedVersion, input.pauseId, ctx.today); }, "Pausa atualizada. Consulte as datas abaixo.");
}

export async function editRecurrenceAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  return mutate(async () => { await editRecurrence(ctx.db, ctx.userId, recurrenceEditInput.parse({ ...Object.fromEntries(form), weekdays: form.getAll("weekdays") })); }, "Modelo atualizado. As tarefas já criadas foram preservadas.");
}
