"use server";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { changeSkillState, saveResource, saveSkill, saveStudySession } from "./repository";

export type SkillActionState = ActionState & { id?: string };
export async function saveSkillAction(_previous: SkillActionState, data: FormData): Promise<SkillActionState> {
  const { db, userId } = await dailyContext();
  let id: string | undefined;
  const result = await mutate(async () => {
    id = await saveSkill(db, userId, {
      ...Object.fromEntries(data),
      goalIds: data.getAll("goalIds"),
      habitIds: data.getAll("habitIds"),
      projectIds: data.getAll("projectIds"),
    });
  }, "Habilidade salva.");
  return { ...result, id };
}
export async function saveSessionAction(_previous: SkillActionState, data: FormData): Promise<SkillActionState> {
  const { db, userId, today } = await dailyContext();
  let id: string | undefined;
  const result = await mutate(async () => {
    id = await saveStudySession(db, userId, today, Object.fromEntries(data));
  }, "Sessão salva.");
  return { ...result, id };
}
export async function saveResourceAction(_previous: SkillActionState, data: FormData): Promise<SkillActionState> {
  const { db, userId } = await dailyContext();
  let id: string | undefined;
  const result = await mutate(async () => {
    id = await saveResource(db, userId, Object.fromEntries(data));
  }, "Material salvo.");
  return { ...result, id };
}
export async function skillStateAction(_previous: ActionState, data: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => {
    await changeSkillState(db, userId, Object.fromEntries(data));
  }, data.get("operation") === "restore" ? "Habilidade restaurada." : "Habilidade arquivada.");
}
