import { goalMeasurementFields } from "./goal-measurement";
import { z } from "zod";
import { civilDate, shiftDate } from "@/features/daily/domain";

export const optionalId = z.union([z.uuid(), z.literal("")]).transform(value => value || null);
export const optionalDate = z.union([civilDate, z.literal("")]).transform(value => value || null);
export const projectStatuses = ["not_started", "planned", "in_progress", "paused", "completed"] as const;
export type ProjectStatus = typeof projectStatuses[number];
export const projectStatusLabels: Record<ProjectStatus, string> = { not_started:"Não iniciado", planned:"Planejado", in_progress:"Em andamento", paused:"Pausado", completed:"Concluído" };
export const projectStatusInput = z.object({ id:z.uuid(), expectedVersion:z.coerce.number().int().positive(), status:z.enum(projectStatuses) });
const entity = { id: z.union([z.uuid(), z.literal("")]), expectedVersion: z.coerce.number().int().nonnegative(), title: z.string().trim().min(1).max(240), description: z.string().trim().max(20000), areaId: z.uuid(), archive: z.enum(["yes", "no"]).default("no") };
export const goalInput = z.object({ ...entity, ...goalMeasurementFields, horizonMonths: z.coerce.number().int().min(1).max(1200), dueDate: optionalDate, status: z.enum(["planned", "active", "paused", "completed", "canceled"]), manualProgress: z.coerce.number().int().min(0).max(100) });
export const projectInput = z.object({ ...entity, startDate: optionalDate, dueDate: optionalDate, status: z.enum(projectStatuses), goalIds: z.array(z.uuid()).max(50) }).refine(value => !value.startDate || !value.dueDate || value.startDate <= value.dueDate);
export const taskLinksInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), areaId: optionalId, projectId: optionalId, goalIds: z.array(z.uuid()).max(50) });
export const weekInput = z.object({ startsOn: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), notes: z.string().trim().max(20000), first: optionalId, second: optionalId, third: optionalId }).refine(value => {
  const ids = [value.first, value.second, value.third].filter(Boolean);
  return new Set(ids).size === ids.length;
});
export function startOfWeek(date: string, startsOn: number) {
  return shiftDate(date, -((new Date(`${date}T12:00:00Z`).getUTCDay() - startsOn + 7) % 7));
}

export const habitGoalsInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), goalIds: z.array(z.uuid()).max(50).refine(ids => new Set(ids).size === ids.length) });
