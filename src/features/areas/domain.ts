import { z } from "zod";

export const areaInput = z.object({
  id: z.union([z.uuid(), z.literal("")]),
  expectedVersion: z.coerce.number().int().nonnegative(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(20000),
  position: z.coerce.number().int().min(1).max(10000),
});
export const areaStateInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), operation: z.enum(["archive", "restore"]) });
