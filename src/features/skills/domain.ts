import { z } from "zod";
import { civilDate } from "@/features/daily/domain";

const links = z.array(z.uuid()).max(20).refine(value => new Set(value).size === value.length);
const version = z.coerce.number().int().nonnegative();
export const skillInput = z.object({
  id: z.union([z.uuid(), z.literal("")]),
  expectedVersion: version,
  name: z.string().trim().min(1).max(240),
  areaId: z.uuid(),
  objective: z.string().max(20000),
  currentLevel: z.string().trim().max(240),
  desiredLevel: z.string().trim().max(240),
  studyPlan: z.string().max(20000),
  manualProgress: z.coerce.number().int().min(0).max(100),
  goalIds: links,
  habitIds: links,
  projectIds: links,
});
export const sessionInput = z.object({
  id: z.uuid(),
  skillId: z.uuid(),
  expectedVersion: version,
  date: civilDate,
  durationMinutes: z.coerce.number().int().min(1).max(1440),
  notes: z.string().max(20000),
  learning: z.string().max(20000),
});
export function resourceHref(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && url.href.length <= 2048 ? url.href : null;
  } catch { return null; }
}
export const resourceInput = z.object({
  id: z.uuid(),
  skillId: z.uuid(),
  expectedVersion: version,
  label: z.string().trim().min(1).max(240),
  url: z.string().trim().max(2048).refine(value => resourceHref(value) !== null).transform(value => resourceHref(value)!),
});
export const skillStateInput = z.object({
  id: z.uuid(),
  expectedVersion: z.coerce.number().int().positive(),
  operation: z.enum(["archive", "restore"]),
});
export const skillFilters = z.object({
  q: z.string().trim().max(160).default(""),
  state: z.enum(["active", "archived", "all"]).default("active"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export function studyTime(minutes: number) {
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  return hours ? hours + "h" + (rest ? " " + rest + "min" : "") : rest + "min";
}
