import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, Target, CheckSquare, Sprout } from "lucide-react";
import { dailyContext } from "@/features/daily/context";
import { areaSections, readAreaWorkspace, type AreaSection } from "@/features/areas/repository";
import { goalStatus, projectStatus } from "@/features/planning/components/entity-list";
import { TaskList } from "@/features/daily/components/views";
import { ContextHelp } from "@/components/ui/context-help";
import { RelatedJournal } from "@/features/journal/components/related";

export const metadata: Metadata = { title: "Área" };
const sections = { projects: { label: "Projetos", icon: FolderKanban }, goals: { label: "Metas", icon: Target }, tasks: { label: "Tarefas", icon: CheckSquare }, habits: { label: "Hábitos", icon: Sprout } };
export default async function AreaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; page?: string }> }) {
  const { db, userId, today } = await dailyContext();
  const id = (await params).id, query = await searchParams;
  const section: AreaSection = areaSections.find(key => key === query.tab) ?? "projects";
  const data = await readAreaWorkspace(db, userId, id, section, Number(query.page ?? 1));
  if (!data) notFound();
  const { area, counts } = data;
  const entities = section === "projects" ? data.projects.map(project => ({ id: project.id, title: project.title, status: projectStatus[project.status], completed: project.status === "completed", dueDate: project.dueDate, progress: null, progressLabel: "" })) : section === "goals" ? data.goals.map(goal => ({ id: goal.id, title: goal.title, status: goalStatus[goal.status], completed: goal.status === "completed", dueDate: goal.dueDate, progress: goal.manualProgress, progressLabel: goal.measurementType==="manual"?"informado":"calculado" })) : data.habits.map(habit => ({ id: habit.id, title: habit.name, status: habit.startedOn > today ? "Ainda não iniciado" : "Cadastrado", completed: false, dueDate: null, progress: null, progressLabel: "" }));
  const pageHref = (page: number) => `/areas/${id}?tab=${section}&page=${page}`;
  return <>
    <ActionLink indicator={false}  href={area.archivedAt ? "/areas?filter=archived" : "/areas"}><ArrowLeft size={16} aria-hidden="true" />Áreas da vida</ActionLink>
    <PageHeader><div><div className="heading-with-help"><h1>{area.name}</h1><ContextHelp label="Organizar uma área">Uma responsabilidade contínua, sem prazo final. Organize entregas em projetos e resultados em metas. Tarefas aparecem pelo vínculo direto ou por um projeto não arquivado desta área, uma vez por área. Um registro pode participar de áreas diferentes pelos seus vínculos; os totais das áreas não devem ser somados. Concluídos permanecem visíveis; arquivados e tarefas/metas canceladas ficam fora.</ContextHelp></div>{area.description && <p className="area-workspace-description">{area.description}</p>}</div><ActionLink indicator={false}  href={`/areas${area.archivedAt ? "?filter=archived" : ""}#area-${id}`}>Gerenciar área</ActionLink></PageHeader>
    {area.archivedAt && <p className="status-tone" data-tone="warning">Área arquivada</p>}
    <nav className="area-workspace-tabs" aria-label="Registros da área">{areaSections.map(key => { const Icon = sections[key].icon; return <Link key={key} href={`/areas/${id}?tab=${key}`} aria-current={section === key ? "page" : undefined}><Icon size={18} aria-hidden="true" /><span>{sections[key].label}</span><strong>{counts[key]}</strong></Link>; })}</nav>
    <Panel className="area-workspace-content" aria-label={sections[section].label}>
      <PanelHeader><h2>{sections[section].label}</h2>{section === "tasks" && <span className="outline-label">{data.pendingTasks} em aberto</span>}<ActionLink  href={section === "tasks" ? `/tasks?area=${id}` : `/${section}`}>Gerenciar {sections[section].label.toLocaleLowerCase("pt-BR")}</ActionLink></PanelHeader>
      {section === "tasks" ? <TaskList tasks={data.tasks.map(row => row.task)} today={today} empty="Nenhuma tarefa vinculada a esta área." /> : entities.length ? <ul className="area-records">{entities.map(entity => <li key={entity.id}><Link href={`/${section}/${entity.id}`}>{entity.title}</Link><div className="area-record-meta"><span className="status-tone" data-tone={entity.completed ? "success" : entity.dueDate && entity.dueDate < today ? "danger" : undefined}>{entity.status}</span>{entity.dueDate && <time dateTime={entity.dueDate} className={entity.dueDate < today && !entity.completed ? "form-error" : "muted"}>{entity.dueDate.split("-").reverse().join("/")}</time>}{entity.progress !== null && <span className="muted">{entity.progress}% {"progressLabel" in entity?entity.progressLabel:""}</span>}</div></li>)}</ul> : <p className="muted">Nenhum registro vinculado a esta área.</p>}
      {data.pages > 1 && <nav className="area-pagination" aria-label="Páginas da área">{data.page > 1 && <ActionLink indicator={false}  href={pageHref(data.page - 1)}>Anterior</ActionLink>}<span>Página {data.page} de {data.pages}</span>{data.page < data.pages && <ActionLink indicator={false}  href={pageHref(data.page + 1)}>Próxima</ActionLink>}</nav>}
    </Panel>
    <RelatedJournal db={db} userId={userId} context={{ area: id }} />
  </>;
}
