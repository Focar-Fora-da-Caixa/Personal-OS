import * as s from "@/lib/db/schema";
import { createGoogleConnectionStore } from "@/lib/google/connection-store";
import { createGoogleProvider } from "@/features/calendar/provider";
import type { AppConfig } from "@/lib/env";
import { eq } from "drizzle-orm";
import { FILE_SCOPE } from "./domain";
export const sheetsCallback = (config: AppConfig) => new URL("/api/integrations/google/sheets/callback", config.BETTER_AUTH_URL).href;
export const sheetsProvider = createGoogleProvider(fetch, { callback: sheetsCallback, scopes: [FILE_SCOPE], incremental: false });
export const sheetsConnection = createGoogleConnectionStore({ connections: s.googleSheetsConnections, states: s.googleSheetsOAuthStates, provider: sheetsProvider,
  callbackUrl: sheetsCallback, hasScopes: scopes => scopes.includes(FILE_SCOPE), label: "Google Sheets", namespace: "sheets", returnPaths: ["/drive", "/finance/sheets"],
  onDisconnect: async (tx, connectionId) => { const [row] = await tx.select().from(s.googleSheetsConnections).where(eq(s.googleSheetsConnections.id, connectionId)); if (row) await tx.delete(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId, row.userId)); },
});
