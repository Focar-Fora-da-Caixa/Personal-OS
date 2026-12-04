import "server-only";
import { DomainError } from "@/lib/domain-error";
import type { AppConfig } from "@/lib/env";
import { calendarToken, invalidateAccess, rejectAccess, assertConnection, type Database } from "./repository";
import { CalendarApiError } from "./api";

export async function googleRead<T>(db: Database, config: AppConfig, userId: string, read: (token: string) => Promise<T>) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const grant = await calendarToken(db, config, userId);
    try {
      const data = await read(grant.token);
      await assertConnection(db, userId, grant.generation, grant.version);
      return { data, generation: grant.generation, version: grant.version };
    } catch (error) {
      if (error instanceof CalendarApiError && error.status === 401) {
        if (attempt === 0) { await invalidateAccess(db, userId, grant.generation); continue; }
        await rejectAccess(db, userId, grant.generation);
        throw new DomainError("Reconecte o Google Calendar para continuar.");
      }
      if (error instanceof DomainError) throw error;
      throw new DomainError(error instanceof CalendarApiError && error.status === 403
        ? "Sem acesso à agenda. Confira se a Calendar API está habilitada e se este calendário continua compartilhado com você."
        : error instanceof CalendarApiError && error.status === 413 ? "Esta consulta excedeu o limite de eventos. Abra esta semana no Google Calendar."
        : "Não foi possível consultar o Google Calendar. Tente novamente em instantes.");
    }
  }
  throw new DomainError("Reconecte o Google Calendar para continuar.");
}
