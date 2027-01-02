import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { traitInput, valueInput } from "./domain";
type Database = MySql2Database<typeof s>;
export async function readIdentity(db: Database, userId: string) {
  const [values, traits, goalLinks, habitLinks, goals, habits] = await Promise.all([
    db.select().from(s.personalValues).where(eq(s.personalValues.userId, userId)).orderBy(asc(s.personalValues.sortOrder)),
    db.select().from(s.identityTraits).where(eq(s.identityTraits.userId, userId)).orderBy(asc(s.identityTraits.createdAt)),
    db.select().from(s.identityGoals).where(eq(s.identityGoals.userId, userId)),
    db.select().from(s.identityHabits).where(eq(s.identityHabits.userId, userId)),
    db.select().from(s.goals).where(and(eq(s.goals.userId, userId), isNull(s.goals.archivedAt))),
    db.select().from(s.habits).where(and(eq(s.habits.userId, userId), isNull(s.habits.archivedAt))),
  ]);
  return { values, traits, goalLinks, habitLinks, goals, habits };
}
export async function saveTrait(db: Database, userId: string, raw: z.input<typeof traitInput>) {
  return db.transaction(tx => saveTraitInTransaction(tx, userId, raw));
}
export async function saveTraitInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, raw: z.input<typeof traitInput>) {
  const input = traitInput.parse(raw);
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const [current] = input.id ? await tx.select().from(s.identityTraits).where(and(eq(s.identityTraits.userId, userId), eq(s.identityTraits.id, input.id))).for("update") : [];
    if ((current?.version ?? 0) !== input.expectedVersion || (input.id && !current)) throw new DomainError("Esta qualidade mudou. Recarregue antes de salvar.");
    if (input.valueId) {
      const [value] = await tx.select().from(s.personalValues).where(and(eq(s.personalValues.userId, userId), eq(s.personalValues.id, input.valueId)));
      if (!value) throw new DomainError("Escolha um dos seus valores.");
    }
    for (const [table, selected] of [[s.goals, input.goalIds], [s.habits, input.habitIds]] as const) {
      if (!selected.length) continue;
      const owned = await tx.select({ id: table.id }).from(table).where(and(eq(table.userId, userId), inArray(table.id, selected)));
      if (owned.length !== selected.length) throw new DomainError("Escolha somente registros da sua conta.");
    }
    const id = current?.id ?? randomUUID();
    const patch = { name: input.name, practice: input.practice, valueId: input.valueId };
    if (current) await tx.update(s.identityTraits).set({ ...patch, version: current.version + 1 }).where(and(eq(s.identityTraits.userId, userId), eq(s.identityTraits.id, id)));
    else await tx.insert(s.identityTraits).values({ id, userId, ...patch });
    await tx.delete(s.identityGoals).where(and(eq(s.identityGoals.userId, userId), eq(s.identityGoals.traitId, id)));
    await tx.delete(s.identityHabits).where(and(eq(s.identityHabits.userId, userId), eq(s.identityHabits.traitId, id)));
    if (input.goalIds.length) await tx.insert(s.identityGoals).values(input.goalIds.map(goalId => ({ userId, traitId: id, goalId })));
    if (input.habitIds.length) await tx.insert(s.identityHabits).values(input.habitIds.map(habitId => ({ userId, traitId: id, habitId })));
    return id;

}
export async function saveValue(db: Database, userId: string, raw: z.input<typeof valueInput>) {
  const input = valueInput.parse(raw);
  const [result] = await db.update(s.personalValues).set({ name: input.name, definition: input.definition, version: input.expectedVersion + 1 }).where(and(eq(s.personalValues.userId, userId), eq(s.personalValues.id, input.id), eq(s.personalValues.version, input.expectedVersion)));
  if (result.affectedRows !== 1) throw new DomainError("Este valor mudou. Recarregue antes de salvar.");
}
