"use server";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { removalInput } from "./domain";
import { removeRecord } from "./repository";

export async function removeRecordAction(_previous: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await removeRecord(db, userId, removalInput.parse(Object.fromEntries(form))); }, "Registro removido.");
}
