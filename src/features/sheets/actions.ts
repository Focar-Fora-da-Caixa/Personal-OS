"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { mutate } from "@/lib/server-action";
import { DomainError } from "@/lib/domain-error";
import { dailyContext } from "@/features/daily/context";
import type { ActionState } from "@/features/daily/domain";
import { sheetsConnection } from "./connection";
import { selectFile, selectTab, prepareSheetPreview, exportCopy } from "./service";
import { readPickerConfig } from "./config";
import { fileIdInput } from "./domain";
function config() { const { config } = readConfig(); if (!config || !readPickerConfig()) throw new DomainError("Google Sheets ainda não está disponível nesta instalação."); return config; }
export async function connectSheetsAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireUserSession(); let url = "";
  const result = await mutate(async () => { url = await sheetsConnection.beginAuthorization(getDatabase(), config(), current.user.id, current.session.id, current.user.email); }, "Abrindo autorização Google.");
  if (result.status === "success") redirect(url); return result;
}
export async function disconnectSheetsAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireUserSession();
  return mutate(() => sheetsConnection.disconnect(getDatabase(), current.user.id), "Arquivos Google desconectados no app. Os arquivos originais, atalhos e valores locais foram preservados.");
}
export async function pickerAccessAction() {
  const current = await requireUserSession();
  try { const c = config(), picker = readPickerConfig()!, grant = await sheetsConnection.token(getDatabase(), c, current.user.id); await sheetsConnection.assertConnection(getDatabase(), current.user.id, grant.generation, grant.version); return { ok: true as const, token: grant.token, version: grant.version, apiKey: picker.apiKey, appId: picker.appId, origin: c.BETTER_AUTH_URL.replace(/\/$/, "") }; }
  catch { return { ok: false as const, message: "Não foi possível abrir a seleção. Confira a conexão de arquivos Google e tente novamente." }; }
}
export async function selectSheetFileAction(fileId: string, version: number) {
  const current = await requireUserSession();
  return mutate(async () => { await selectFile(getDatabase(), config(), current.user.id, fileIdInput.parse(fileId), z.number().int().nonnegative().parse(version)); }, "Arquivo selecionado.");
}
export async function selectSheetTabAction(_state: ActionState, form: FormData) {
  const current = await requireUserSession();
  const result = await mutate(() => selectTab(getDatabase(), config(), current.user.id, z.coerce.number().int().nonnegative().parse(form.get("sheetId")), z.coerce.number().int().nonnegative().parse(form.get("version"))), "Aba selecionada.");
  if (result.status === "success") redirect("/finance/sheets/view"); return result;
}
export async function previewSheetAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireUserSession(); let id = "";
  const result = await mutate(async () => { id = await prepareSheetPreview(getDatabase(), config(), current.user.id); }, "Prévia preparada.");
  if (result.status === "success") redirect(`/finance/plan/import/${id}`); return result;
}
export async function exportSheetCopyAction(_state: ActionState, form: FormData) {
  const { db, userId, today } = await dailyContext();
  const result = await mutate(() => { z.literal("yes").parse(form.get("confirm")); return exportCopy(db, config(), userId, z.uuid().parse(form.get("requestId")), z.coerce.number().int().nonnegative().parse(form.get("version")), today.slice(0, 7)); }, "Cópia exportada e conferida. A nova aba de dados está selecionada para leitura.");
  revalidatePath("/finance/sheets"); return result;
}
