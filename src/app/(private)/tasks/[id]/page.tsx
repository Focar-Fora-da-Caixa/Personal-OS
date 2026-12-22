import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { TaskList } from "@/features/daily/components/views";
import { planningOptions } from "@/features/planning/repository";
import { TaskLinksForm } from "@/features/planning/components/forms";
import { projects, taskGoals, tasks } from "@/lib/db/schema";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId, today } = await dailyContext();
  const { id } = await params;
  const [task] = await db.select().from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.id, id)));
  if (!task) notFound();
  if (task.archivedAt) return <><PageHeader><div><p className="eyebrow">Tarefa arquivada</p><h1>{task.title}</h1></div><ActionLink  href="/search">Voltar à busca</ActionLink></PageHeader><section className="panel"><h2>Registro preservado</h2>{task.description && <p className="search-archived-copy">{task.description}</p>}{task.scheduledDate && <p className="muted">Data planejada: {task.scheduledDate.split("-").reverse().join("/")}</p>}<p className="record-management-link"><RemovalLink kind="task" id={id} /></p></section></>;

  const [options, links] = await Promise.all([planningOptions(db, userId), db.select().from(taskGoals).where(and(eq(taskGoals.userId, userId), eq(taskGoals.taskId, id)))]);
  if (task.projectId && !options.projects.some(project => project.id === task.projectId)) {
    const [archived] = await db.select().from(projects).where(and(eq(projects.userId, userId), eq(projects.id, task.projectId)));
    if (archived) options.projects.push({ ...archived, title: `${archived.title} (arquivado)` });
  }
  return <><PageHeader><div><h1>{task.title}</h1></div><ActionLink  href="/tasks">Todas as tarefas</ActionLink></PageHeader><div className="daily-grid"><section className="panel"><h2>Execução e planejamento</h2>{task.recurrenceRuleId && <ContextHelp label="Execução e planejamento">Esta tarefa é uma ocorrência de uma série. Editar ou concluir afeta apenas esta data. <Link className="text-link" href="/tasks/recurring">Gerenciar séries</Link></ContextHelp>}<TaskList tasks={[task]} today={today} /></section><section className="panel planning-panel"><h2>Área, projeto e metas</h2><TaskLinksForm task={task} options={options} goalIds={links.map(link => link.goalId)} /></section></div><p className="record-management-link"><RemovalLink kind="task" id={id} /></p></>;
}
