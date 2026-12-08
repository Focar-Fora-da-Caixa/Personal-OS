import { randomUUID } from "node:crypto";
import { z } from "zod";
import { seal, unseal } from "./crypto";
import { DomainError } from "@/lib/domain-error";
import { googleEventSchema } from "./write-domain";
const ticketSchema = z.object({ mode: z.enum(["create", "edit"]), calendarId: z.string().min(1).max(1024), eventId: z.string().regex(/^[A-Za-z0-9_-]{1,1024}$/).optional(), etag: googleEventSchema.shape.etag.optional(),
  generation: z.number().int().nonnegative(), version: z.number().int().nonnegative(), timezone: z.string().min(1).max(100), requestId: z.string().uuid(), expires: z.number(), original: z.object({ start: googleEventSchema.shape.start, end: googleEventSchema.shape.end }).optional() });
export type EventTicket = z.infer<typeof ticketSchema>;
const context = (user: string, session: string) => JSON.stringify(["calendar-write-v1", user, session]);
export function eventTicket(secret: string, user: string, session: string, value: Omit<EventTicket, "requestId" | "expires">) {
  return seal(secret, context(user, session), JSON.stringify(ticketSchema.parse({ ...value, requestId: randomUUID(), expires: Date.now() + 2 * 3600000 })));
}
export function readEventTicket(secret: string, user: string, session: string, token: unknown) {
  try {
    if (typeof token !== "string" || token.length > 12000) throw new Error();
    const ticket = ticketSchema.parse(JSON.parse(unseal(secret, context(user, session), token)));
    if (ticket.expires <= Date.now() || (ticket.mode === "edit" && (!ticket.eventId || !ticket.etag || !ticket.original))) throw new Error();
    return ticket;
  } catch { throw new DomainError("Este formulário expirou ou a sessão mudou. Reabra o evento para continuar."); }
}
