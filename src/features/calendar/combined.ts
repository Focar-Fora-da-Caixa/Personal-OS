import "server-only";
import type { AppConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import type { calendarWindow } from "./domain";
import { connectionStatus, selectedCalendars, type Database } from "./repository";
import { googleRead } from "./service";
import { listEvents } from "./api";
import { icloudStatus, icloudSelections, icloudRead } from "./icloud/repository";
import { icloudProvider } from "./icloud/provider";
import type { AgendaResult } from "./components/agenda";

export type AgendaProvider = "google" | "icloud";
export async function connectedAgenda(db: Database, config: AppConfig, userId: string, window: ReturnType<typeof calendarWindow>, providers: AgendaProvider[] = ["icloud", "google"]): Promise<AgendaResult[]> {
  const groups = await Promise.all(providers.map(async provider => {
    const apple = provider === "icloud", label = apple ? "iCloud" : "Google";
    const status = await (apple ? icloudStatus(db, userId) : connectionStatus(db, userId));
    if (status.state === "disconnected") return [];
    if (status.state === "needs_reauth") return [{ source: { calendarId: `${provider}:connection`, title: label, color: null }, events: [], error: `Reconecte ${label} para atualizar os eventos.` }];
    const calendars = await (apple ? icloudSelections(db, userId) : selectedCalendars(db, userId));
    return Promise.all(calendars.map(async calendar => {
      const source = { ...calendar, calendarId: `${provider}:${calendar.calendarId}`, title: providers.length > 1 ? `${calendar.title} · ${label}` : calendar.title };
      try {
        const read = apple ? await icloudRead(db, config.BETTER_AUTH_SECRET, userId, credentials => icloudProvider.events(credentials, calendar.calendarId, window)) : await googleRead(db, config, userId, token => listEvents(token, calendar.calendarId, window));
        return { source, events: read.data.map(event => ({ ...event, key: `${provider}:${event.key}`, ...(provider === "google" ? { editHref: `/calendar/events/edit?${new URLSearchParams({ calendarId: calendar.calendarId, eventId: (JSON.parse(event.key) as string[])[1] })}` } : {}) })), error: "" };
      } catch (error) { return { source, events: [], error: error instanceof DomainError ? error.message : `Não foi possível atualizar ${label}.` }; }
    }));
  }));
  return groups.flat();
}
