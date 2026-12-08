"use server";
import { goalProgressInput } from "./goal-measurement";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { goalInput, habitGoalsInput, projectInput, projectStatusInput, taskLinksInput, weekInput } from "./domain";
import { saveGoal, updateGoalProgress, saveHabitGoals, saveProject, changeProjectStatus, saveTaskLinks, saveWeek } from "./repository";

export async function goalAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveGoal(db, userId, goalInput.parse(Object.fromEntries(form))); }, "Meta salva.");
}
export async function projectAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveProject(db, userId, projectInput.parse({ ...Object.fromEntries(form), goalIds: form.getAll("goalIds") })); }, "Projeto salvo.");
}
export async function taskLinksAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveTaskLinks(db, userId, taskLinksInput.parse({ ...Object.fromEntries(form), goalIds: form.getAll("goalIds") })); }, "Vínculos salvos.");
}
export async function weekAction(_state: ActionState, form: FormData) {
  const { db, userId, weekStartsOn } = await dailyContext();
  return mutate(async () => { await saveWeek(db, userId, weekStartsOn, weekInput.parse(Object.fromEntries(form))); }, "Semana salva.");
}

export async function habitGoalsAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveHabitGoals(db, userId, habitGoalsInput.parse({ ...Object.fromEntries(form), goalIds: form.getAll("goalIds") })); }, "Metas do hábito atualizadas.");
}

export async function projectStatusAction(_state: ActionState, form: FormData) {
  const { db,userId } = await dailyContext();
  return mutate(async () => { await changeProjectStatus(db,userId,projectStatusInput.parse(Object.fromEntries(form))); },"Status do projeto atualizado.");
}

export async function goalProgressAction(_state:ActionState,form:FormData) {
  const {db,userId}=await dailyContext();
  return mutate(async()=>{await updateGoalProgress(db,userId,goalProgressInput.parse(Object.fromEntries(form)));},"Progresso atualizado.");
}
