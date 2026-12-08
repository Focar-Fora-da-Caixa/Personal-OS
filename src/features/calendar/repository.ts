import { eq } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { digest } from "./crypto";
import { callbackUrl, googleProvider, hasCalendarScopes } from "./provider";
import { createGoogleConnectionStore, type Database } from "@/lib/google/connection-store";
import { DomainError } from "@/lib/domain-error";
export type { Database } from "@/lib/google/connection-store";
export const { connectionStatus, beginAuthorization, finishAuthorization, finishAuthorizationWithReturn, disconnect: disconnectCalendar, token: calendarToken, invalidateAccess, rejectAccess, assertConnection } = createGoogleConnectionStore({
  connections: s.googleConnections, states: s.googleOAuthStates, provider: googleProvider, callbackUrl, hasScopes: hasCalendarScopes, label: "Google Calendar", returnPaths: ["/calendar/events/new"],
  onDisconnect: async (tx, connectionId) => { await tx.delete(s.googleCalendarSelections).where(eq(s.googleCalendarSelections.connectionId, connectionId)); },
});
const conflict = () => new DomainError("A conexão mudou. Recarregue a página e tente novamente.");
export async function selectedCalendars(db: Database, userId: string) {
  return db.select({ calendarId: s.googleCalendarSelections.calendarId, title: s.googleCalendarSelections.title, color: s.googleCalendarSelections.color })
    .from(s.googleCalendarSelections).innerJoin(s.googleConnections, eq(s.googleConnections.id, s.googleCalendarSelections.connectionId)).where(eq(s.googleConnections.userId, userId));
}
export async function saveSelections(db: Database, userId: string, generation: number, version: number, calendars: { calendarId: string; title: string; color: string | null }[]) {
  if (calendars.length > 5 || new Set(calendars.map(c => c.calendarId)).size !== calendars.length) throw new DomainError("Escolha até cinco calendários.");
  await db.transaction(async tx => {
    const [row] = await tx.select().from(s.googleConnections).where(eq(s.googleConnections.userId, userId)).for("update");
    if (!row || row.state !== "active" || row.generation !== generation || row.version !== version) throw conflict();
    await tx.delete(s.googleCalendarSelections).where(eq(s.googleCalendarSelections.connectionId, row.id));
    if (calendars.length) await tx.insert(s.googleCalendarSelections).values(calendars.map(c => ({ connectionId: row.id, calendarKey: digest(c.calendarId), ...c })));
    await tx.update(s.googleConnections).set({ version: row.version + 1 }).where(eq(s.googleConnections.id, row.id));
  });
}
