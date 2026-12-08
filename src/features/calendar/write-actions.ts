"use server";
import { redirect } from "next/navigation";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { mutate } from "@/lib/server-action";
import { DomainError } from "@/lib/domain-error";
import type { ActionState } from "@/features/daily/domain";
import { dailyContext } from "@/features/daily/context";
import { beginAuthorization } from "./repository";
import { googleCalendarWriteProvider } from "./provider";
import { eventDraftSchema } from "./write-domain";
import { saveGoogleCalendarEvent } from "./write-service";

export async function authorizeCalendarWriteAction(_state: ActionState, _form: FormData) {
  void _state; void _form;
  const current = await requireUserSession(), { config } = readConfig(); let url = "";
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão Google não está configurada.");
    url = await beginAuthorization(getDatabase(), config, current.user.id, current.session.id, current.user.email, googleCalendarWriteProvider, "/calendar/events/new");
  }, "Abrindo autorização Google.");
  if (result.status === "success") redirect(url);
  return result;
}
export async function saveCalendarEventAction(_state: ActionState, form: FormData) {
  void _state;
  const current = await requireUserSession(), { config } = readConfig(), { timezone } = await dailyContext();
  let destination = "";
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão Google não está configurada.");
    const draft = eventDraftSchema.parse({ title: form.get("title"), description: form.get("description"), location: form.get("location"), start: form.get("start"), end: form.get("end"), allDay: form.get("allDay") === "yes" });
    const saved = await saveGoogleCalendarEvent(getDatabase(), config, current.user.id, current.session.id, timezone, form.get("ticket"), draft);
    destination = `/calendar/events/edit?${new URLSearchParams({ calendarId: saved.calendarId, eventId: saved.id, notice: "saved" })}`;
  }, "Evento salvo no Google Calendar.");
  if (result.status === "success") redirect(destination);
  return result;
}
export async function deleteCalendarEventAction(_state: ActionState, form: FormData) {
  void _state;
  const current = await requireUserSession(), { config } = readConfig(), { timezone } = await dailyContext();
  const result = await mutate(async () => {
    if (!config) throw new DomainError("A conexão Google não está configurada.");
    if (form.get("confirm") !== "yes") throw new DomainError("Confirme a exclusão deste evento no Google Calendar.");
    await saveGoogleCalendarEvent(getDatabase(), config, current.user.id, current.session.id, timezone, form.get("ticket"), null, true);
  }, "Evento excluído do Google Calendar.");
  if (result.status === "success") redirect("/calendar?provider=google&notice=event-deleted");
  return result;
}
