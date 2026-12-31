import { eq } from "drizzle-orm";
import { connectionStatus, type Database } from "@/features/calendar/repository";
import { icloudStatus } from "@/features/calendar/icloud/repository";
import { sheetsConnection } from "@/features/sheets/connection";
import { syncObservations } from "@/lib/db/schema";

export async function readConnections(db: Database, userId: string) {
  const [google, apple, files, observations] = await Promise.all([
    connectionStatus(db, userId),
    icloudStatus(db, userId),
    sheetsConnection.connectionStatus(db, userId),
    db.select().from(syncObservations).where(eq(syncObservations.userId, userId)),
  ]);
  return [
    { source: "google", name: "Google Calendar", href: "/calendar?provider=google", ...google },
    { source: "icloud", name: "iCloud", href: "/calendar?provider=icloud", state: apple.state, version: apple.version },
    { source: "drive", name: "Google Drive", href: "/drive", ...files },
    { source: "sheets", name: "Google Sheets", href: "/finance/sheets", ...files },
  ].map(connection => ({ ...connection, observation: connection.state === "active" ? observations.find(row => row.source === connection.source && row.connectionVersion === connection.version) ?? null : null }));
}
