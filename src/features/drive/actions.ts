"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireUserSession } from "@/lib/auth/server";
import { readConfig } from "@/lib/env";
import { getDatabase } from "@/lib/db/client";
import { DomainError } from "@/lib/domain-error";
import { mutate } from "@/lib/server-action";
import { sheetsConnection } from "@/features/sheets/connection";
import { readPickerConfig } from "@/features/sheets/config";
import type { ActionState } from "@/features/daily/domain";
import { saveDriveGroup, saveDriveShortcut } from "./repository";
import { refreshDriveFile, selectDriveFile } from "./service";
function config() { const { config } = readConfig(); if (!config) throw new DomainError("Conexão Google indisponível nesta instalação."); return config; }
export async function connectDriveAction(_previous: ActionState, _data: FormData) {
  void _previous; void _data;
  const current = await requireUserSession(); let url = "";
  const result = await mutate(async () => {
    if (!readPickerConfig()) throw new DomainError("Seletor Google indisponível nesta instalação.");
    url = await sheetsConnection.beginAuthorization(getDatabase(), config(), current.user.id, current.session.id, current.user.email, undefined, "/drive");
  }, "Abrindo autorização Google.");
  if (result.status === "success") redirect(url); return result;
}
export async function selectDriveFileAction(file: { id: string; resourceKey?: string }, version: number): Promise<ActionState & { id?: string }> {
  const current = await requireUserSession(); let id: string | undefined;
  const result = await mutate(async () => { id = await selectDriveFile(getDatabase(), config(), current.user.id, file.id, z.number().int().nonnegative().parse(version), file.resourceKey ?? null); }, "Atalho adicionado.");
  return { ...result, id };
}
export async function saveDriveAction(_previous: ActionState, data: FormData) {
  const current = await requireUserSession();
  return mutate(() => saveDriveShortcut(getDatabase(), current.user.id, { ...Object.fromEntries(data), favorite: data.get("favorite") === "yes", showOnHome: data.get("showOnHome") === "yes", projectIds: data.getAll("projectIds"), skillIds: data.getAll("skillIds") }), "Atalho salvo.");
}
export async function saveDriveGroupAction(_previous: ActionState, data: FormData): Promise<ActionState & { id?: string }> {
  const current = await requireUserSession(); let id: string | undefined;
  const result = await mutate(async () => { id = await saveDriveGroup(getDatabase(), current.user.id, Object.fromEntries(data)); }, "Grupo salvo.");
  return { ...result, id };
}
export async function refreshDriveAction(_previous: ActionState, data: FormData) {
  const current = await requireUserSession();
  return mutate(async () => { await refreshDriveFile(getDatabase(), config(), current.user.id, z.uuid().parse(data.get("id")), false); }, "Informações atualizadas.");
}
