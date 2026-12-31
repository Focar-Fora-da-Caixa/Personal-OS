import "server-only";
import { and, asc, eq, lt, sql } from "drizzle-orm";
import type { Database } from "@/features/calendar/repository";
import type { AppConfig } from "@/lib/env";
import * as s from "@/lib/db/schema";
import { connectionStatus, selectedCalendars } from "@/features/calendar/repository";
import { googleRead } from "@/features/calendar/service";
import { listCalendars } from "@/features/calendar/api";
import { icloudRead, icloudStatus, icloudSelections } from "@/features/calendar/icloud/repository";
import { icloudProvider } from "@/features/calendar/icloud/provider";
import { sheetsConnection } from "@/features/sheets/connection";
import { getBinding, readSheets } from "@/features/sheets/service";
import { sheetMetadata } from "@/features/sheets/api";
import { refreshDriveFile } from "@/features/drive/service";

type Source = typeof s.syncObservations.$inferSelect.source;
type Status = typeof s.syncObservations.$inferSelect.status;
const day = 24 * 60 * 60 * 1000;

async function checkSource(db: Database, userId: string, source: Source, version: number, check: () => Promise<Status>, now: Date) {
  let status: Status;
  try { status = await check(); } catch { status = "error"; }
  const values = { userId, source, connectionVersion: version, status, checkedAt: now };
  // A slower job cannot overwrite a newer observation. Changed connections are ignored when read.
  await db.insert(s.syncObservations).values(values).onDuplicateKeyUpdate({ set: {
    connectionVersion: sql`IF(checked_at <= ${now}, ${version}, connection_version)`,
    status: sql`IF(checked_at <= ${now}, ${status}, status)`,
    checkedAt: sql`GREATEST(checked_at, ${now})`,
  } });
  return status;
}

export async function checkIntegrations(db: Database, config: AppConfig, userId: string, now = new Date()) {
  const [google, apple, files] = await Promise.all([
    connectionStatus(db, userId), icloudStatus(db, userId), sheetsConnection.connectionStatus(db, userId),
  ]);
  const checks: Promise<Status>[] = [];
  if (google.state === "active") checks.push(checkSource(db, userId, "google", google.version, async () => {
    const [remote, selected] = await Promise.all([googleRead(db, config, userId, listCalendars), selectedCalendars(db, userId)]);
    return selected.every(item => remote.data.some(calendar => calendar.calendarId === item.calendarId && calendar.readable)) ? "ok" : "partial";
  }, now));
  if (apple.state === "active") checks.push(checkSource(db, userId, "icloud", apple.version, async () => {
    const [remote, selected] = await Promise.all([icloudRead(db, config.BETTER_AUTH_SECRET, userId, credentials => icloudProvider.calendars(credentials)), icloudSelections(db, userId)]);
    return selected.every(item => remote.data.some(calendar => calendar.calendarId === item.calendarId)) ? "ok" : "partial";
  }, now));
  if (files.state === "active") {
    const binding = await getBinding(db, userId);
    if (binding) checks.push(checkSource(db, userId, "sheets", files.version, async () => {
      const remote = await readSheets(db, config, userId, token => sheetMetadata(token, binding.spreadsheetId, fetch));
      return binding.sheetId === null || remote.data.tabs.some(tab => tab.sheetId === binding.sheetId) ? "ok" : "partial";
    }, now));
    const shortcuts = await db.select({ id: s.driveShortcuts.id }).from(s.driveShortcuts)
      .where(and(eq(s.driveShortcuts.userId, userId), lt(sql`COALESCE(${s.driveShortcuts.lastSyncAttemptAt}, ${s.driveShortcuts.verifiedAt})`, new Date(now.getTime() - day))))
      .orderBy(asc(sql`COALESCE(${s.driveShortcuts.lastSyncAttemptAt}, ${s.driveShortcuts.verifiedAt})`), asc(s.driveShortcuts.id)).limit(3);
    if (shortcuts.length) checks.push(checkSource(db, userId, "drive", files.version, async () => {
      const results = await Promise.allSettled(shortcuts.map(async shortcut => {
        try { await refreshDriveFile(db, config, userId, shortcut.id, false); }
        finally { await db.update(s.driveShortcuts).set({ lastSyncAttemptAt: now }).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, shortcut.id))); }
      }));
      return results.every(result => result.status === "fulfilled") ? "ok" : "partial";
    }, now));
  }
  return Promise.all(checks);
}
