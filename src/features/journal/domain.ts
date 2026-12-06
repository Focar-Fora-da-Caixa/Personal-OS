import { z } from "zod";
import { civilDate } from "@/features/daily/domain";

export const journalKinds = ["journal", "note", "reflection", "learning", "gratitude", "observation"] as const;
export const journalLabels: Record<typeof journalKinds[number], string> = { journal: "Diário", note: "Nota", reflection: "Reflexão", learning: "Aprendizado", gratitude: "Gratidão", observation: "Observação" };
const ids = z.array(z.uuid()).max(20).refine(values => new Set(values).size === values.length);
export const journalInput = z.object({ id: z.union([z.uuid(), z.literal("")]), expectedVersion: z.coerce.number().int().nonnegative(), date: civilDate, title: z.string().trim().max(240), body: z.string().max(100000).refine(value => value.trim().length > 0), kind: z.enum(journalKinds), areaId: z.union([z.uuid(), z.literal("")]).transform(value => value || null), goalIds: ids, projectIds: ids, reviewIds: ids });
export const journalVersionInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), operation: z.enum(["archive", "restore"]) });
const optionalDate = z.union([civilDate, z.literal("")]).optional().transform(value => value || undefined);
const optionalId = z.union([z.uuid(), z.literal("")]).optional().transform(value => value || undefined);
export const journalFilters = z.object({ q: z.string().trim().max(160).default(""), kind: z.enum(journalKinds).optional(), state: z.enum(["active", "archived", "all"]).default("active"), from: optionalDate, to: optionalDate, area: optionalId, goal: optionalId, project: optionalId, review: optionalId, page: z.coerce.number().int().min(1).max(10000).default(1) }).refine(value => !value.from || !value.to || value.from <= value.to);
export type JournalFilters = z.infer<typeof journalFilters>;
export function journalTitle(value: { title: string; date: string; kind: typeof journalKinds[number] }) { return value.title || `${journalLabels[value.kind]} · ${value.date.split("-").reverse().join("/")}`; }
