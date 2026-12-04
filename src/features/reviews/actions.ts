"use server";
import { redirect } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { reviewInput, reopenReviewInput } from "./domain";
import { saveWeeklyReview, reopenReview } from "./repository";

export async function saveReviewAction(_state: ActionState, form: FormData) {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext();
  let id = "", created = false;
  const result = await mutate(async () => {
    const input = reviewInput.parse(Object.fromEntries(form));
    id = await saveWeeklyReview(db, userId, today, timezone, weekStartsOn, input);
    created = !input.id;
  }, "Revisão salva.");
  if (result.status === "success" && created) redirect(`/reviews/${id}`);
  return result;
}
export async function reopenReviewAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await reopenReview(db, userId, reopenReviewInput.parse(Object.fromEntries(form))); }, "Revisão reaberta. A conclusão anterior permanece no histórico.");
}
