import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { GoalProgressPanel,GoalProgressHistory } from "@/features/planning/components/goal-progress";
import { readGoalProgressHistory } from "@/features/planning/repository";
import { RelatedSkills } from "@/features/skills/components/related";
import { RelatedJournal } from "@/features/journal/components/related";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { GoalHabits } from "@/features/planning/components/goal-habits";
import { readGoalJourneys } from "@/features/planning/repository";
import { GoalJourneyPanel } from "@/features/planning/components/goal-journey";
import { CaptureForm } from "@/features/daily/components/forms";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { TaskList } from "@/features/daily/components/views";
import { listTasks } from "@/features/daily/repository";
import { planningOptions } from "@/features/planning/repository";
import { GoalForm } from "@/features/planning/components/forms";
import { goalStatus } from "@/features/planning/components/entity-list";
import { goals, projectGoals, projects, taskGoals } from "@/lib/db/schema";

export default async function GoalPage({ params,searchParams }: { params: Promise<{ id: string }>;searchParams:Promise<{historyPage?:string}> }) {
  const { db, userId, today, timezone } = await dailyContext(); const { id } = await params;
  const [goal] = await db.select().from(goals).where(and(eq(goals.userId, userId), eq(goals.id, id)));
  if (!goal) notFound();
  const query=await searchParams;
  const rawPage=Number(query.historyPage??1),historyPage=Number.isSafeInteger(rawPage)&&rawPage>0?Math.min(rawPage,10000):1;
  const history=await readGoalProgressHistory(db,userId,id,historyPage);
  const [options, allTasks, links, linkedProjects] = await Promise.all([planningOptions(db, userId), listTasks(db, userId), db.select().from(taskGoals).where(and(eq(taskGoals.userId, userId), eq(taskGoals.goalId, id))), db.select({ id: projects.id, title: projects.title }).from(projectGoals).innerJoin(projects, and(eq(projects.userId, projectGoals.userId), eq(projects.id, projectGoals.projectId))).where(and(eq(projectGoals.userId, userId), eq(projectGoals.goalId, id)))]);
  const tasks = allTasks.filter(task => links.some(link => link.taskId === task.id));
  const journey = (await readGoalJourneys(db, userId, allTasks, today, timezone)).find(item => item.goal.id === id)!;
  return <><PageHeader><div><p className="eyebrow">{goal.archivedAt ? "Meta arquivada" : goalStatus[goal.status]} · Horizonte de {goal.horizonMonths} meses</p><h1>{goal.title}</h1></div><ActionLink  href="/goals">Todas as metas</ActionLink></PageHeader><GoalJourneyPanel journey={journey} /><div className="daily-grid"><div className="stack"><GoalProgressPanel goal={goal}/><GoalProgressHistory expanded={query.historyPage!==undefined} events={history} page={historyPage} goalId={id} timezone={timezone}/><GoalHabits db={db} userId={userId} goalId={id} today={today} /><section className="panel"><h2>Projetos que contribuem</h2>{linkedProjects.length ? <ul className="linked-list">{linkedProjects.map(project => <li key={project.id}><Link className="text-link" href={`/projects/${project.id}`}>{project.title}</Link></li>)}</ul> : <ContextHelp label="Projetos que contribuem">Vincule esta meta no formulário de um projeto.</ContextHelp>}</section><section className="panel" id="goal-plan"><h2>Próximas ações da meta</h2>{!goal.archivedAt && goal.status !== "canceled" && goal.status !== "completed" && <CaptureForm goalId={id} />}<ContextHelp label="Próximas ações da meta">Crie uma ação aqui ou vincule tarefas existentes pelos detalhes de cada tarefa. As tarefas dos projetos também contribuem para o percurso acima.</ContextHelp><h3>Tarefas vinculadas diretamente</h3><TaskList tasks={tasks} today={today} empty="Abra uma tarefa para vinculá-la diretamente a esta meta." /></section></div><section className="panel planning-panel" id="goal-details"><h2>Detalhes da meta</h2>{goal.archivedAt ? <ContextHelp label="Detalhes da meta">A meta foi arquivada. Seus vínculos continuam preservados.</ContextHelp> : <GoalForm key={goal.id} value={goal} options={options} />}</section></div><RelatedJournal db={db} userId={userId} context={{ goal: id }} /><RelatedSkills db={db} userId={userId} kind="goal" id={id} /><p className="record-management-link"><RemovalLink kind="goal" id={id} /></p></>;
}
