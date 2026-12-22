import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { RelatedDrive } from "@/features/drive/components/shortcuts";
import { RelatedSkills } from "@/features/skills/components/related";
import { RelatedJournal } from "@/features/journal/components/related";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { ViewSwitch } from "@/components/views/view-switch";
import { TaskBoard } from "@/features/daily/components/task-board";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { CaptureForm } from "@/features/daily/components/forms";
import { TaskList } from "@/features/daily/components/views";
import { listTasks } from "@/features/daily/repository";
import { planningOptions } from "@/features/planning/repository";
import { ProjectForm } from "@/features/planning/components/forms";
import { projectStatus } from "@/features/planning/components/entity-list";
import { goals, projectGoals, projects } from "@/lib/db/schema";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const { db, userId, today } = await dailyContext(); const { id } = await params;
  const [project] = await db.select().from(projects).where(and(eq(projects.userId, userId), eq(projects.id, id)));
  if (!project) notFound();
  const [options, allTasks, linkedGoals] = await Promise.all([planningOptions(db, userId), listTasks(db, userId), db.select({ id: goals.id, title: goals.title }).from(projectGoals).innerJoin(goals, and(eq(goals.userId, projectGoals.userId), eq(goals.id, projectGoals.goalId))).where(and(eq(projectGoals.userId, userId), eq(projectGoals.projectId, id)))]);
  const view = (await searchParams).view === "board" ? "board" : "list";
  const tasks = allTasks.filter(task => task.projectId === id);
  const eligible = tasks.filter(task => task.status !== "canceled"); const done = eligible.filter(task => task.status === "done").length;
  return <><PageHeader><div><p className="eyebrow">{project.archivedAt ? "Projeto arquivado" : projectStatus[project.status]}</p><h1>{project.title}</h1><p>{done} de {eligible.length} tarefas concluídas.</p></div><ActionLink  href="/projects">Todos os projetos</ActionLink></PageHeader><div className="daily-grid"><div className="stack"><section className="panel"><PanelHeader><h2>Tarefas do projeto</h2><ViewSwitch path={`/projects/${id}`} view={view} /></PanelHeader>{!project.archivedAt && <CaptureForm projectId={id} />}{view === "board" ? <TaskBoard tasks={tasks} today={today} /> : <TaskList tasks={tasks} today={today} empty="Adicione uma tarefa ou vincule uma tarefa existente ao projeto." />}</section><section className="panel"><h2>Metas vinculadas</h2>{linkedGoals.length ? <ul className="linked-list">{linkedGoals.map(goal => <li key={goal.id}><Link className="text-link" href={`/goals/${goal.id}`}>{goal.title}</Link></li>)}</ul> : <ContextHelp label="Metas vinculadas">Selecione as metas no formulário do projeto.</ContextHelp>}</section></div><section className="panel planning-panel"><h2>Detalhes do projeto</h2>{project.archivedAt ? <ContextHelp label="Detalhes do projeto">O projeto foi arquivado. Suas tarefas e relações foram preservadas.</ContextHelp> : <ProjectForm value={project} options={options} goalIds={linkedGoals.map(goal => goal.id)} />}</section></div><RelatedDrive db={db} userId={userId} kind="project" id={id} /><RelatedJournal db={db} userId={userId} context={{ project: id }} /><RelatedSkills db={db} userId={userId} kind="project" id={id} /><p className="record-management-link"><RemovalLink kind="project" id={id} /></p></>;
}
