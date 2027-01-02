import { goalProgressInput,measurementSnapshot,resolveMeasurement,measurementChanged,measurementDefinitionChanged,type GoalMeasurement } from "./goal-measurement";
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, isNotNull, isNull, lte, ne } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { shiftDate } from "@/features/daily/domain";
import { startOfWeek, type goalInput, type projectInput, type projectStatusInput, type taskLinksInput, type weekInput } from "./domain";
import type { z } from "zod";
import { goalJourney } from "./journey";

type Database = MySql2Database<typeof s>;
type Reader = Pick<Database, "select">;
export async function readGoalJourneys(db: Database, userId: string, tasks: typeof s.tasks.$inferSelect[], today: string, timezone: string) {
  const [goals, projects, taskLinks, projectLinks] = await Promise.all([
    db.select().from(s.goals).where(eq(s.goals.userId, userId)),
    db.select().from(s.projects).where(eq(s.projects.userId, userId)),
    db.select().from(s.taskGoals).where(eq(s.taskGoals.userId, userId)),
    db.select().from(s.projectGoals).where(eq(s.projectGoals.userId, userId)),
  ]);
  return goals.map(goal => goalJourney(goal, tasks, projects, taskLinks, projectLinks, today, timezone));
}
const conflict = () => new DomainError("Este registro mudou em outra aba. Recarregue para continuar.");
async function requireArea(db: Reader, userId: string, id: string, currentAreaId?: string | null) {
  const [area] = await db.select().from(s.areas).where(and(eq(s.areas.userId, userId), eq(s.areas.id, id))).for("update");
  if (!area || (area.archivedAt && currentAreaId !== id)) throw new DomainError("Escolha uma área ativa da sua vida.");
}
async function requireGoals(db: Reader, userId: string, ids: string[]) {
  for (const id of new Set(ids)) {
    const [goal] = await db.select().from(s.goals).where(and(eq(s.goals.userId, userId), eq(s.goals.id, id), isNull(s.goals.archivedAt)));
    if (!goal) throw new DomainError("Uma das metas não está mais disponível. Recarregue a lista.");
  }
}
export async function planningOptions(db: Database, userId: string) {
  const [areas, projects, goals] = await Promise.all([
    db.select().from(s.areas).where(eq(s.areas.userId, userId)).orderBy(asc(s.areas.archivedAt), asc(s.areas.sortOrder), asc(s.areas.id)),
    db.select().from(s.projects).where(and(eq(s.projects.userId, userId), isNull(s.projects.archivedAt))).orderBy(desc(s.projects.createdAt)),
    db.select().from(s.goals).where(and(eq(s.goals.userId, userId), isNull(s.goals.archivedAt))).orderBy(desc(s.goals.createdAt)),
  ]);
  return { areas, projects, goals };
}
export async function saveGoal(db: Database, userId: string, input: z.infer<typeof goalInput>) {
  return db.transaction(tx => saveGoalInTransaction(tx, userId, input));
}
export async function saveGoalInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, input: z.infer<typeof goalInput>) {
  const { id: givenId, expectedVersion, archive, measurementType,baselineValue,targetValue,currentValue,measurementUnit,manualProgress,...baseValues } = input;
  const id = givenId || randomUUID();
    const [current] = givenId ? await tx.select().from(s.goals).where(and(eq(s.goals.userId, userId), eq(s.goals.id, givenId), isNull(s.goals.archivedAt))).for("update") : [];
    if (givenId && (!current || current.version !== expectedVersion)) throw conflict();
    await requireArea(tx, userId, input.areaId, current?.areaId);
    const before=current?measurementSnapshot(current):undefined;
    const after=resolveMeasurement({measurementType,baselineValue,targetValue,currentValue,measurementUnit,manualProgress},before);
    const values={...baseValues,...after};
    if (!givenId) {
      if (expectedVersion !== 0 || archive === "yes") throw conflict();
      await tx.insert(s.goals).values({ id, userId, ...values });
    } else {
      const [result] = await tx.update(s.goals).set({ ...values, version: expectedVersion + 1, archivedAt: archive === "yes" ? new Date() : null }).where(and(eq(s.goals.userId, userId), eq(s.goals.id, id), eq(s.goals.version, expectedVersion), isNull(s.goals.archivedAt)));
      if (result.affectedRows !== 1) throw conflict();
    }
    if(!before||measurementChanged(before,after))await appendGoalProgress(tx,userId,id,before,after,expectedVersion+1);

  return id;
}
export async function saveProject(db: Database, userId: string, input: z.infer<typeof projectInput>) {
  return db.transaction(tx => saveProjectInTransaction(tx, userId, input));
}
export async function saveProjectInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, input: z.infer<typeof projectInput>) {
  const { id: givenId, expectedVersion, archive, goalIds, ...values } = input;
  const id = givenId || randomUUID();
    const [current] = givenId ? await tx.select().from(s.projects).where(and(eq(s.projects.userId, userId), eq(s.projects.id, givenId), isNull(s.projects.archivedAt))).for("update") : [];
    if (givenId && (!current || current.version !== expectedVersion)) throw conflict();
    await requireArea(tx, userId, input.areaId, current?.areaId); await requireGoals(tx, userId, goalIds);
    if (!givenId) {
      if (expectedVersion !== 0 || archive === "yes") throw conflict();
      await tx.insert(s.projects).values({ id, userId, ...values });
    } else {
      const [result] = await tx.update(s.projects).set({ ...values, version: expectedVersion + 1, archivedAt: archive === "yes" ? new Date() : null }).where(and(eq(s.projects.userId, userId), eq(s.projects.id, id), eq(s.projects.version, expectedVersion), isNull(s.projects.archivedAt)));
      if (result.affectedRows !== 1) throw conflict();
    }
    const archivedLinks = await tx.select({ goalId: s.projectGoals.goalId }).from(s.projectGoals).innerJoin(s.goals, and(eq(s.goals.userId, s.projectGoals.userId), eq(s.goals.id, s.projectGoals.goalId))).where(and(eq(s.projectGoals.userId, userId), eq(s.projectGoals.projectId, id), isNotNull(s.goals.archivedAt)));
    const savedGoalIds = [...new Set([...goalIds, ...archivedLinks.map(link => link.goalId)])];
    await tx.delete(s.projectGoals).where(and(eq(s.projectGoals.userId, userId), eq(s.projectGoals.projectId, id)));
    if (savedGoalIds.length) await tx.insert(s.projectGoals).values(savedGoalIds.map(goalId => ({ userId, projectId: id, goalId })));

  return id;
}
export async function saveTaskLinks(db: Database, userId: string, input: z.infer<typeof taskLinksInput>) {
  return db.transaction(tx => saveTaskLinksInTransaction(tx, userId, input));
}
export async function saveTaskLinksInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, input: z.infer<typeof taskLinksInput>) {
    const [current] = await tx.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, input.id), isNull(s.tasks.archivedAt))).for("update");
    if (!current || current.version !== input.expectedVersion) throw conflict();
    if (input.areaId) await requireArea(tx, userId, input.areaId, current.areaId);
    if (input.projectId) {
      const [project] = await tx.select().from(s.projects).where(and(eq(s.projects.userId, userId), eq(s.projects.id, input.projectId)));
      if (!project || (project.archivedAt && current.projectId !== project.id)) throw new DomainError("Escolha um projeto ativo.");
    }
    await requireGoals(tx, userId, input.goalIds);
    const [result] = await tx.update(s.tasks).set({ areaId: input.areaId, projectId: input.projectId, version: input.expectedVersion + 1 }).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, input.id), eq(s.tasks.version, input.expectedVersion), isNull(s.tasks.archivedAt)));
    if (result.affectedRows !== 1) throw conflict();
    const archivedLinks = await tx.select({ goalId: s.taskGoals.goalId }).from(s.taskGoals).innerJoin(s.goals, and(eq(s.goals.userId, s.taskGoals.userId), eq(s.goals.id, s.taskGoals.goalId))).where(and(eq(s.taskGoals.userId, userId), eq(s.taskGoals.taskId, input.id), isNotNull(s.goals.archivedAt)));
    const savedGoalIds = [...new Set([...input.goalIds, ...archivedLinks.map(link => link.goalId)])];
    await tx.delete(s.taskGoals).where(and(eq(s.taskGoals.userId, userId), eq(s.taskGoals.taskId, input.id)));
    if (savedGoalIds.length) await tx.insert(s.taskGoals).values(savedGoalIds.map(goalId => ({ userId, taskId: input.id, goalId })));

}
export async function readWeek(db: Reader, userId: string, date: string, weekStartsOn: number) {
  const [plan] = await db.select().from(s.weeklyPlans).where(and(eq(s.weeklyPlans.userId, userId), lte(s.weeklyPlans.startsOn, date), gte(s.weeklyPlans.endsOn, date)));
  const startsOn = plan?.startsOn ?? startOfWeek(date, weekStartsOn);
  const priorities = plan ? await db.select().from(s.weeklyPriorities).where(and(eq(s.weeklyPriorities.userId, userId), eq(s.weeklyPriorities.planId, plan.id))).orderBy(asc(s.weeklyPriorities.slot)) : [];
  return { plan, priorities, startsOn, endsOn: shiftDate(startsOn, 6) };
}
export async function saveWeek(db: Database, userId: string, weekStartsOn: number, input: z.infer<typeof weekInput>) {
  return db.transaction(tx => writeWeek(tx, userId, weekStartsOn, input));
}
export async function writeWeek(tx: Parameters<Parameters<Database["transaction"]>[0]>[0], userId: string, weekStartsOn: number, input: z.infer<typeof weekInput>) {
  const endsOn = shiftDate(input.startsOn, 6);
  const selected = [input.first, input.second, input.third].map((taskId, index) => ({ taskId, slot: index + 1 })).filter((value): value is { taskId: string; slot: number } => !!value.taskId);
  if (new Set(selected.map(value => value.taskId)).size !== selected.length) throw new DomainError("Escolha prioridades diferentes.");
  await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  const [existing] = await tx.select().from(s.weeklyPlans).where(and(eq(s.weeklyPlans.userId, userId), eq(s.weeklyPlans.startsOn, input.startsOn))).for("update");
  if ((existing?.version ?? 0) !== input.expectedVersion) throw conflict();
  const [overlap] = await tx.select().from(s.weeklyPlans).where(and(eq(s.weeklyPlans.userId, userId), ne(s.weeklyPlans.startsOn, input.startsOn), lte(s.weeklyPlans.startsOn, endsOn), gte(s.weeklyPlans.endsOn, input.startsOn)));
  if (overlap) throw new DomainError("Esta semana cruza um planejamento já salvo. Abra a semana existente; o início dela foi preservado ao mudar as preferências.");
  for (const item of [...selected].sort((a, b) => a.taskId.localeCompare(b.taskId))) {
    const [task] = await tx.select().from(s.tasks).where(and(eq(s.tasks.userId, userId), eq(s.tasks.id, item.taskId), isNull(s.tasks.archivedAt))).for("update");
    if (!task?.scheduledDate || task.scheduledDate < input.startsOn || task.scheduledDate > endsOn || task.status === "canceled") throw new DomainError("Escolha tarefas planejadas para esta semana.");
  }
  const id = existing?.id ?? randomUUID();
  if (!existing) await tx.insert(s.weeklyPlans).values({ id, userId, startsOn: input.startsOn, endsOn, weekStartsOn, notes: input.notes });
  else await tx.update(s.weeklyPlans).set({ notes: input.notes, version: existing.version + 1 }).where(and(eq(s.weeklyPlans.userId, userId), eq(s.weeklyPlans.id, id)));
  await tx.delete(s.weeklyPriorities).where(and(eq(s.weeklyPriorities.userId, userId), eq(s.weeklyPriorities.planId, id)));
  if (selected.length) await tx.insert(s.weeklyPriorities).values(selected.map(item => ({ ...item, userId, planId: id })));
  return { id, version: (existing?.version ?? 0) + 1 };
}

export async function readHabitGoals(db: Reader, userId: string, habitId: string) {
  return db.select({ id: s.goals.id, title: s.goals.title, archivedAt: s.goals.archivedAt }).from(s.habitGoals)
    .innerJoin(s.goals, and(eq(s.goals.userId, s.habitGoals.userId), eq(s.goals.id, s.habitGoals.goalId)))
    .where(and(eq(s.habitGoals.userId, userId), eq(s.habitGoals.habitId, habitId))).orderBy(asc(s.goals.title));
}
export async function saveHabitGoals(db: Database, userId: string, input: { id: string; expectedVersion: number; goalIds: string[] }) {
  await db.transaction(async tx => {
    const [habit] = await tx.select().from(s.habits).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id), isNull(s.habits.archivedAt))).for("update");
    if (!habit || habit.version !== input.expectedVersion) throw conflict();
    await requireGoals(tx, userId, input.goalIds);
    // Archived goals cannot be newly selected or silently detached by this form.
    const existing = await readHabitGoals(tx, userId, input.id);
    const goalIds = [...new Set([...input.goalIds, ...existing.filter(goal => goal.archivedAt).map(goal => goal.id)])];
    await tx.delete(s.habitGoals).where(and(eq(s.habitGoals.userId, userId), eq(s.habitGoals.habitId, input.id)));
    if (goalIds.length) await tx.insert(s.habitGoals).values(goalIds.map(goalId => ({ userId, habitId: input.id, goalId })));
    await tx.update(s.habits).set({ version: habit.version + 1 }).where(and(eq(s.habits.userId, userId), eq(s.habits.id, input.id)));
  });
}
export async function readGoalHabits(db: Database, userId: string, goalId: string) {
  return db.select({ id: s.habits.id, name: s.habits.name, archivedAt: s.habits.archivedAt }).from(s.habitGoals)
    .innerJoin(s.habits, and(eq(s.habits.userId, s.habitGoals.userId), eq(s.habits.id, s.habitGoals.habitId)))
    .where(and(eq(s.habitGoals.userId, userId), eq(s.habitGoals.goalId, goalId))).orderBy(asc(s.habits.name));
}


export async function changeProjectStatus(db: Database, userId: string, input: z.infer<typeof projectStatusInput>) {
  await db.transaction(async tx => {
    const [current] = await tx.select().from(s.projects).where(and(eq(s.projects.userId,userId),eq(s.projects.id,input.id),isNull(s.projects.archivedAt))).for("update");
    if (!current || current.version !== input.expectedVersion) throw conflict();
    if (current.status === input.status) return;
    const [result] = await tx.update(s.projects).set({ status:input.status,version:current.version+1 }).where(and(eq(s.projects.userId,userId),eq(s.projects.id,input.id),eq(s.projects.version,input.expectedVersion),isNull(s.projects.archivedAt)));
    if (result.affectedRows !== 1) throw conflict();
  });
}


type GoalTx=Parameters<Parameters<Database["transaction"]>[0]>[0];
async function appendGoalProgress(tx:GoalTx,userId:string,goalId:string,before:GoalMeasurement|undefined,after:GoalMeasurement,version:number) {
  await tx.insert(s.goalProgressEvents).values({id:randomUUID(),userId,goalId,kind:!before||measurementDefinitionChanged(before,after)?"configured":"updated",previousSnapshot:before??null,snapshot:after,sourceVersion:version});
}
export async function updateGoalProgress(db:Database,userId:string,input:z.infer<typeof goalProgressInput>) {
  return db.transaction(tx => updateGoalProgressInTransaction(tx, userId, input));
}
export async function updateGoalProgressInTransaction(tx: Parameters<Parameters<Database["transaction"]>[0]>[0],userId:string,input:z.infer<typeof goalProgressInput>) {
    const [goal]=await tx.select().from(s.goals).where(and(eq(s.goals.userId,userId),eq(s.goals.id,input.id),isNull(s.goals.archivedAt))).for("update");
    if(!goal||goal.version!==input.expectedVersion)throw conflict();
    if(goal.status==="canceled")throw new DomainError("Reative a meta antes de registrar progresso.");
    const before=measurementSnapshot(goal);
    if(before.measurementType==="manual"&&input.manualProgress===undefined)throw new DomainError("Informe o percentual atual.");
    if(before.measurementType!=="manual"&&input.currentValue==null)throw new DomainError("Informe o valor atual.");
    const after=resolveMeasurement({...before,manualProgress:input.manualProgress??before.manualProgress,currentValue:input.currentValue??before.currentValue});
    const [result]=await tx.update(s.goals).set({...after,version:goal.version+1}).where(and(eq(s.goals.userId,userId),eq(s.goals.id,goal.id),eq(s.goals.version,input.expectedVersion),isNull(s.goals.archivedAt)));
    if(result.affectedRows!==1)throw conflict();
    if(measurementChanged(before,after))await appendGoalProgress(tx,userId,goal.id,before,after,goal.version+1);

}
export async function readGoalProgressHistory(db:Database,userId:string,goalId:string,page=1) {
  const safePage=Number.isSafeInteger(page)&&page>0?Math.min(page,10000):1;
  return db.select().from(s.goalProgressEvents).where(and(eq(s.goalProgressEvents.userId,userId),eq(s.goalProgressEvents.goalId,goalId))).orderBy(desc(s.goalProgressEvents.sourceVersion)).limit(21).offset((safePage-1)*20);
}
