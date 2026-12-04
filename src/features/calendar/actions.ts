"use server";
import { revalidatePath } from "next/cache";
import { icloudInput, icloudProvider } from "./icloud/provider";
import { connectICloud, disconnectICloud, icloudRead, saveICloudSelections } from "./icloud/repository";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { mutate } from "@/lib/server-action";
import { DomainError } from "@/lib/domain-error";
import type { ActionState } from "@/features/daily/domain";
import { beginAuthorization, disconnectCalendar, saveSelections } from "./repository";
import { listCalendars } from "./api";
import { googleRead } from "./service";

export async function connectCalendarAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireOwnerSession(), { config } = readConfig();
  let url = "";
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão Google ainda não foi configurada.");
    url = await beginAuthorization(getDatabase(), config, current.user.id, current.session.id, current.user.email);
  }, "Abrindo autorização Google.");
  if (result.status === "success") redirect(url);
  return result;
}
export async function disconnectCalendarAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireOwnerSession();
  return mutate(() => disconnectCalendar(getDatabase(), current.user.id), "Agenda desconectada no app.");
}
export async function selectCalendarsAction(_state: ActionState, form: FormData) {
  const current = await requireOwnerSession(), { config } = readConfig(), db = getDatabase();
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão Google ainda não foi configurada.");
    const input = z.object({ ids: z.array(z.string().min(1).max(1024)).max(5).refine(ids => new Set(ids).size === ids.length), version: z.coerce.number().int().nonnegative() }).parse({ ids: form.getAll("calendarId"), version: form.get("version") });
    const { data, generation, version } = await googleRead(db, config, current.user.id, listCalendars);
    if (version !== input.version) throw new DomainError("A seleção mudou. Recarregue a página.");
    const selected = input.ids.map(id => data.find(c => c.calendarId === id && c.readable));
    if (selected.some(c => !c)) throw new DomainError("Um dos calendários não está disponível para leitura. Recarregue a lista.");
    await saveSelections(db, current.user.id, generation, version, selected.map(c => ({ calendarId: c!.calendarId, title: c!.title, color: c!.color })));
  }, "Calendários selecionados.");
  if (result.status === "success") redirect("/calendar?provider=google&notice=selected");
  return result;
}

export async function connectICloudAction(_state: ActionState, form: FormData) {
  const current = await requireOwnerSession(), { config } = readConfig();
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão ainda não foi configurada.");
    const input = icloudInput.parse(Object.fromEntries(form));
    await connectICloud(getDatabase(), config.BETTER_AUTH_SECRET, current.user.id, input.email, input.password, input.version);
  }, "iCloud conectado.");
  // A failed attempt also consumes a connection version; keep the retry form current.
  revalidatePath("/calendar");
  if (result.status === "success") redirect("/calendar?provider=icloud&manage=1&notice=icloud-connected");
  return result;
}
export async function disconnectICloudAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireOwnerSession();
  return mutate(() => disconnectICloud(getDatabase(), current.user.id), "iCloud desconectado no app.");
}
export async function selectICloudCalendarsAction(_state: ActionState, form: FormData) {
  const current = await requireOwnerSession(), { config } = readConfig(), db = getDatabase();
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão ainda não foi configurada.");
    const input = z.object({ ids: z.array(z.string().min(1).max(1024)).max(5).refine(ids => new Set(ids).size === ids.length), version: z.coerce.number().int().nonnegative() }).parse({ ids: form.getAll("calendarId"), version: form.get("version") });
    const found = await icloudRead(db, config.BETTER_AUTH_SECRET, current.user.id, credentials => icloudProvider.calendars(credentials));
    if (found.version !== input.version) throw new DomainError("A seleção mudou. Recarregue a página.");
    const selected = input.ids.map(id => found.data.find(c => c.calendarId === id && c.readable));
    if (selected.some(c => !c)) throw new DomainError("Um dos calendários não está disponível. Recarregue a lista.");
    await saveICloudSelections(db, current.user.id, found.generation, found.version, selected.map(c => ({ calendarId: c!.calendarId, title: c!.title, color: c!.color })));
  }, "Calendários selecionados.");
  if (result.status === "success") redirect("/calendar?provider=icloud&notice=selected");
  return result;
}
