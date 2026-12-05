import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { TaskList } from "@/features/daily/components/views";
import { planningOptions } from "@/features/planning/repository";
import { TaskLinksForm } from "@/features/planning/components/forms";
import { projects, taskGoals, tasks } from "@/lib/db/schema";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId, today } = await dailyContext();
  const { id } = await params;
  const [task] = await db.select().from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.id, id), isNull(tasks.archivedAt)));
  if (!task) notFound();
  const [options, links] = await Promise.all([planningOptions(db, userId), db.select().from(taskGoals).where(and(eq(taskGoals.userId, userId), eq(taskGoals.taskId, id)))]);
  if (task.projectId && !options.projects.some(project => project.id === task.projectId)) {
    const [archived] = await db.select().from(projects).where(and(eq(projects.userId, userId), eq(projects.id, task.projectId)));
    if (archived) options.projects.push({ ...archived, title: `${archived.title} (arquivado)` });
  }
  return <><div className="page-heading"><div><p className="eyebrow">Tarefa e contexto</p><h1>{task.title}</h1><p>Conecte esta tarefa ao que ela ajuda a construir.</p></div><Link className="text-link" href="/tasks">Todas as tarefas</Link></div><div className="daily-grid"><section className="panel"><h2>Execução e planejamento</h2>{task.recurrenceRuleId && <p className="panel-copy">Esta tarefa é uma ocorrência de uma série. Editar ou concluir afeta apenas esta data. <Link className="text-link" href="/tasks/recurring">Gerenciar séries</Link></p>}<TaskList tasks={[task]} today={today} /></section><section className="panel planning-panel"><h2>Área, projeto e metas</h2><TaskLinksForm task={task} options={options} goalIds={links.map(link => link.goalId)} /></section></div><p className="record-management-link"><RemovalLink kind="task" id={id} /></p></>;
}
