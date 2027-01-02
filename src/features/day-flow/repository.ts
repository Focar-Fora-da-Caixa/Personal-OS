import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { flowSaveInput, flowApplyInput, flowStateInput, freshFlow, withoutFlowReference, type FlowBlock } from "./domain";
type Database = MySql2Database<typeof s>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const conflict = () => new DomainError("O roteiro mudou em outra aba. Recarregue antes de salvar.");
export async function readFlow(db: Database, userId: string, date: string) {
  const [[template], [day]] = await Promise.all([
    db.select().from(s.dayFlowTemplates).where(eq(s.dayFlowTemplates.userId, userId)),
    db.select().from(s.dayFlows).where(and(eq(s.dayFlows.userId, userId), eq(s.dayFlows.date, date))),
  ]);
  return { template, day };
}
export async function flowOptions(db: Database | Tx, userId: string) {
  const [areas, projects, habits] = await Promise.all([
    db.select({ id: s.areas.id, name: s.areas.name }).from(s.areas).where(and(eq(s.areas.userId, userId), isNull(s.areas.archivedAt))),
    db.select({ id: s.projects.id, name: s.projects.title }).from(s.projects).where(and(eq(s.projects.userId, userId), isNull(s.projects.archivedAt))),
    db.select({ id: s.habits.id, name: s.habits.name }).from(s.habits).where(and(eq(s.habits.userId, userId), isNull(s.habits.archivedAt))),
  ]);
  return { areas, projects, habits };
}
async function validateReferences(tx: Tx, userId: string, blocks: FlowBlock[], date: string, template: boolean) {
  for (const block of blocks) {
    if (template && (block.taskIds.length || block.state !== "todo")) throw new DomainError("O modelo guarda hábitos e focos; tarefas e estados pertencem a cada dia.");
    if (block.scope !== "none") {
      const table = block.scope === "project" ? s.projects : s.areas;
      const [owned] = await tx.select({ id: table.id }).from(table).where(and(eq(table.userId, userId), eq(table.id, block.scopeId!), isNull(table.archivedAt)));
      if (!owned) throw new DomainError("Escolha uma área ou um projeto ativo da sua conta.");
    }
    if (block.habitIds.length) {
      const owned = await tx.select({ id: s.habits.id }).from(s.habits).where(and(eq(s.habits.userId, userId), inArray(s.habits.id, block.habitIds), isNull(s.habits.archivedAt)));
      if (owned.length !== block.habitIds.length) throw new DomainError("Escolha hábitos ativos da sua conta.");
    }
    if (block.taskIds.length) {
      const owned = await tx.select({ id: s.tasks.id }).from(s.tasks).where(and(eq(s.tasks.userId, userId), inArray(s.tasks.id, block.taskIds), eq(s.tasks.scheduledDate, date), isNull(s.tasks.archivedAt)));
      if (owned.length !== block.taskIds.length) throw new DomainError("Escolha tarefas planejadas para este dia.");
    }
  }
}
export async function saveFlow(db: Database, userId: string, today: string, raw: z.input<typeof flowSaveInput>) {
  return db.transaction(tx => saveFlowInTransaction(tx, userId, today, raw));
}
export async function saveFlowInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, today: string, raw: z.input<typeof flowSaveInput>) {
  const input = flowSaveInput.parse(raw);
  if (input.target === "day" && input.date > today && input.blocks.some(block => block.state !== "todo")) throw new DomainError("Encerre blocos somente no dia ou depois dele.");
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const table = input.target === "template" ? s.dayFlowTemplates : s.dayFlows;
    const where = input.target === "template" ? eq(s.dayFlowTemplates.userId, userId) : and(eq(s.dayFlows.userId, userId), eq(s.dayFlows.date, input.date));
    const [current] = await tx.select().from(table).where(where).for("update");
    if ((current?.version ?? 0) !== input.expectedVersion) throw conflict();
    await validateReferences(tx, userId, input.blocks, input.date, input.target === "template");
    const id = current?.id ?? randomUUID();
    if (current) await tx.update(table).set({ blocks: input.blocks, version: current.version + 1 }).where(and(eq(table.userId, userId), eq(table.id, id)));
    else if (input.target === "template") await tx.insert(s.dayFlowTemplates).values({ id, userId, blocks: input.blocks });
    else await tx.insert(s.dayFlows).values({ id, userId, date: input.date, blocks: input.blocks });
    return id;

}
export async function applyFlow(db: Database, userId: string, raw: z.input<typeof flowApplyInput>) {
  return db.transaction(tx => applyFlowInTransaction(tx, userId, raw));
}
export async function applyFlowInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, raw: z.input<typeof flowApplyInput>) {
  const input = flowApplyInput.parse(raw);
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const [template] = await tx.select().from(s.dayFlowTemplates).where(eq(s.dayFlowTemplates.userId, userId));
    const [day] = await tx.select().from(s.dayFlows).where(and(eq(s.dayFlows.userId, userId), eq(s.dayFlows.date, input.date))).for("update");
    if (!template || template.version !== input.templateVersion || (day?.version ?? 0) !== input.expectedVersion) throw conflict();
    if (day) throw new DomainError("Este dia já tem um roteiro. Edite os blocos para preservar o que você planejou.");
    const blocks = freshFlow(template.blocks);
    // Archived links can survive in older templates; only live owned references are applied.
    const options = await flowOptions(tx, userId);
    const habits = new Set(options.habits.map(row => row.id));
    for (const block of blocks) {
      block.habitIds = block.habitIds.filter(id => habits.has(id));
      if (block.scope !== "none" && !options[block.scope === "area" ? "areas" : "projects"].some(row => row.id === block.scopeId)) { block.scope = "none"; block.scopeId = null; }
    }
    await tx.insert(s.dayFlows).values({ id: randomUUID(), userId, date: input.date, blocks });

}
export async function setFlowState(db: Database, userId: string, today: string, raw: z.input<typeof flowStateInput>) {
  return db.transaction(tx => setFlowStateInTransaction(tx, userId, today, raw));
}
export async function setFlowStateInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, today: string, raw: z.input<typeof flowStateInput>) {
  const input = flowStateInput.parse(raw);
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const [day] = await tx.select().from(s.dayFlows).where(and(eq(s.dayFlows.userId, userId), eq(s.dayFlows.id, input.id))).for("update");
    if (!day || day.version !== input.expectedVersion) throw conflict();
    if (day.date > today) throw new DomainError("Encerre blocos somente no dia ou depois dele.");
    if (!day.blocks.some(block => block.id === input.blockId)) throw conflict();
    await tx.update(s.dayFlows).set({ blocks: day.blocks.map(block => block.id === input.blockId ? { ...block, state: input.state } : block), version: day.version + 1 }).where(and(eq(s.dayFlows.userId, userId), eq(s.dayFlows.id, day.id)));

}
export async function pruneFlowReferences(tx: Tx, userId: string, kind: "task" | "habit" | "project" | "area", id: string) {
  for (const table of [s.dayFlows, s.dayFlowTemplates]) {
    const rows = await tx.select().from(table).where(eq(table.userId, userId)).for("update");
    for (const row of rows) {
      const blocks = withoutFlowReference(row.blocks, kind, id);
      if (JSON.stringify(blocks) !== JSON.stringify(row.blocks)) await tx.update(table).set({ blocks, version: row.version + 1 }).where(and(eq(table.userId, userId), eq(table.id, row.id)));
    }
  }
}
