"use server";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { saveJournal, toggleJournalArchive } from "./repository";

export async function saveJournalAction(_previous: ActionState, data: FormData): Promise<ActionState & { id?: string }> {
  const { db, userId } = await dailyContext(); let id: string | undefined;
  const result = await mutate(async () => { id = await saveJournal(db, userId, { ...Object.fromEntries(data), goalIds: data.getAll("goalIds"), projectIds: data.getAll("projectIds"), reviewIds: data.getAll("reviewIds") }); }, "Registro salvo.");
  return { ...result, id };
}
export async function archiveJournalAction(_previous: ActionState, data: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await toggleJournalArchive(db, userId, Object.fromEntries(data)); }, data.get("operation") === "restore" ? "Registro restaurado." : "Registro arquivado.");
}
