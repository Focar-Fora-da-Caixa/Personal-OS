import { z } from "zod";
const links = z.array(z.uuid()).max(50).refine(ids => new Set(ids).size === ids.length);
export const traitInput = z.object({ id: z.union([z.uuid(), z.literal("")]), expectedVersion: z.coerce.number().int().nonnegative(), name: z.string().trim().min(1).max(100), practice: z.string().trim().min(1).max(2000), valueId: z.union([z.uuid(), z.literal(""), z.null()]).transform(value => value || null), goalIds: links, habitIds: links });
export const valueInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), name: z.string().trim().min(1).max(120), definition: z.string().trim().min(1).max(2000) });
