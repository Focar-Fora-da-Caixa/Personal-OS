"use server";
import { redirect } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { mutate } from "@/lib/server-action";
import { settingsInput, prepareInput, decisionInput } from "./domain";
import { saveGuideSettings, preparePeriod, decideGuide } from "./repository";
export async function guideSettingsAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(async () => { await saveGuideSettings(db, userId, settingsInput.parse({ ...Object.fromEntries(form), enabled: form.get("enabled") === "yes" })); }, "Horários do guia salvos.");
}
export async function prepareAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  const result = await mutate(async () => { await preparePeriod(ctx.db, ctx.userId, ctx.timezone, ctx.weekStartsOn, ctx.today, prepareInput.parse({ ...Object.fromEntries(form), priorities: form.getAll("priorities"), rest: form.get("rest") === "yes" })); }, "Planejamento confirmado.");
  if (result.status === "success") redirect("/guide");
  return result;
}
export async function guideDecisionAction(_state: ActionState, form: FormData) {
  const ctx = await dailyContext();
  let destination = "/guide";
  const result = await mutate(async () => {
    const input = decisionInput.parse(Object.fromEntries(form));
    await decideGuide(ctx.db, ctx.userId, ctx.timezone, ctx.weekStartsOn, input);
    if (input.operation === "resume") destination = `/guide?stage=${input.kind}&date=${input.startsOn}`;
  }, "Preferência registrada.");
  if (result.status === "success") redirect(destination);
  return result;
}
