"use server";
import { applySheetPreview } from "@/features/sheets/service";
import { readConfig } from "@/lib/env";
import { readImportPreview } from "./repository";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dailyContext } from "@/features/daily/context";
import { mutate } from "@/lib/server-action";
import { DomainError } from "@/lib/domain-error";
import type { ActionState } from "@/features/daily/domain";
import { lineInput, editLineInput, valueInput, parsePlanCsv, MAX_CSV_BYTES } from "./domain";
import { applyImport, createImportPreview, createPlanLine, editPlanLine, removeEmptyLine, savePlanValue } from "./repository";
export async function createPlanLineAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(() => createPlanLine(db, userId, lineInput.parse(Object.fromEntries(form))), "Item criado. Escolha um mês na grade para preencher o valor.");
}
export async function savePlanValueAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext(); let month = "";
  const result = await mutate(async () => { const input = valueInput.parse(Object.fromEntries(form)); month = input.month; await savePlanValue(db, userId, input); }, "Planejamento salvo.");
  if (result.status === "success") redirect(`/finance/plan?from=${month}&notice=saved`);
  return result;
}
export async function previewPlanImportAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext(); let id = "";
  const result = await mutate(async () => {
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > MAX_CSV_BYTES || !file.name.toLowerCase().endsWith(".csv")) throw new DomainError("Selecione um CSV de até 1,5 MB no modelo do planejamento.");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
    id = await createImportPreview(db, userId, parsePlanCsv(text));
  }, "Prévia preparada.");
  if (result.status === "success") redirect(`/finance/plan/import/${id}`);
  return result;
}
export async function applyPlanImportAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  const result = await mutate(async () => {
    const id = z.uuid().parse(form.get("id")), run = await readImportPreview(db, userId, id);
    if (run?.source) { const { config } = readConfig(); if (!config) throw new DomainError("A conexão Google não está disponível."); await applySheetPreview(db, config, userId, id); }
    else await applyImport(db, userId, id);
  }, "Planejamento importado.");
  if (result.status === "success") redirect("/finance/plan?notice=imported");
  return result;
}

export async function editPlanLineAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  return mutate(() => editPlanLine(db, userId, editLineInput.parse(Object.fromEntries(form))), "Nome e grupo atualizados em todos os meses.");
}
export async function removeEmptyLineAction(_state: ActionState, form: FormData) {
  const { db, userId } = await dailyContext();
  const result = await mutate(() => removeEmptyLine(db, userId, z.uuid().parse(form.get("id"))), "Item vazio removido.");
  if (result.status === "success") redirect("/finance/plan");
  return result;
}
