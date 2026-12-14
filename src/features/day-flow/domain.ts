import { z } from "zod";
import { civilDate } from "@/features/daily/domain";

const ids = z.array(z.uuid()).max(40).refine(value => new Set(value).size === value.length, "Escolha cada registro uma única vez.");
export const flowBlockInput = z.object({
  id: z.uuid(), title: z.string().trim().min(1).max(100),
  time: z.union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), z.literal(""), z.null()]).transform(value => value || null),
  scope: z.enum(["none", "project", "area"]), scopeId: z.uuid().nullable(),
  habitIds: ids, taskIds: ids, action: z.enum(["none", "inbox", "tomorrow"]),
  state: z.enum(["todo", "done", "skipped"]),
}).refine(value => value.scope === "none" ? value.scopeId === null : !!value.scopeId, "Escolha a área ou o projeto do bloco.");
export const flowBlocksInput = z.array(flowBlockInput).max(16).refine(value => new Set(value.map(block => block.id)).size === value.length);
export type FlowBlock = z.infer<typeof flowBlockInput>;
export const flowSaveInput = z.object({ target: z.enum(["template", "day"]), date: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), blocks: flowBlocksInput });
export const flowApplyInput = z.object({ date: civilDate, templateVersion: z.coerce.number().int().positive(), expectedVersion: z.coerce.number().int().nonnegative() });
export const flowStateInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive(), blockId: z.uuid(), state: z.enum(["todo", "done", "skipped"]) });
export function freshFlow(blocks: FlowBlock[]): FlowBlock[] { return blocks.map(block => ({ ...block, habitIds: [...block.habitIds], taskIds: [], state: "todo" })); }
export function flowAssignments<T extends { id: string; status: string; areaId: string | null; projectId: string | null }, H extends { habit: { id: string } }>(blocks: FlowBlock[], tasks: T[], habits: H[]) {
  const assignedTasks = new Set<string>(), assignedHabits = new Set<string>();
  const reserved = new Set(blocks.flatMap(block => block.taskIds));
  const active = tasks.filter(task => task.status !== "canceled");
  const groups = blocks.map(block => {
    const matchingTasks = active.filter(task => !assignedTasks.has(task.id) && (block.taskIds.includes(task.id) || (!reserved.has(task.id) && ((block.scope === "project" && task.projectId === block.scopeId) || (block.scope === "area" && task.areaId === block.scopeId)))));
    const matchingHabits = habits.filter(row => block.habitIds.includes(row.habit.id) && !assignedHabits.has(row.habit.id));
    matchingTasks.forEach(task => assignedTasks.add(task.id)); matchingHabits.forEach(row => assignedHabits.add(row.habit.id));
    return { block, tasks: matchingTasks, habits: matchingHabits };
  });
  return { groups, remainingTasks: active.filter(task => !assignedTasks.has(task.id)), remainingHabits: habits.filter(row => !assignedHabits.has(row.habit.id)) };
}
export function withoutFlowReference(blocks: FlowBlock[], kind: "task" | "habit" | "project" | "area", id: string): FlowBlock[] {
  return blocks.map(block => ({ ...block, taskIds: kind === "task" ? block.taskIds.filter(value => value !== id) : block.taskIds, habitIds: kind === "habit" ? block.habitIds.filter(value => value !== id) : block.habitIds, ...(block.scope === kind && block.scopeId === id ? { scope: "none" as const, scopeId: null } : {}) }));
}
