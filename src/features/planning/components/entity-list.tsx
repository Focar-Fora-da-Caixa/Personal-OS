import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { listTasks } from "@/features/daily/repository";
import { planningOptions } from "../repository";
import { GoalForm, ProjectForm } from "./forms";

export const goalStatus = { planned: "Planejada", active: "Ativa", paused: "Pausada", completed: "Concluída", canceled: "Cancelada" };
export const projectStatus = { not_started: "Não iniciado", planned: "Planejado", in_progress: "Em andamento", paused: "Pausado", completed: "Concluído" };
export async function EntityList({ kind }: { kind: "projects" | "goals" }) {
  const { db, userId } = await dailyContext();
  const [options, tasks] = await Promise.all([planningOptions(db, userId), listTasks(db, userId)]);
  const entities = kind === "goals" ? options.goals : options.projects;
  return <><div className="page-heading"><div><h1>{kind === "goals" ? "Metas" : "Projetos"}</h1></div></div><div className="daily-grid"><section className="entity-grid">{entities.length ? entities.map(entity => {
    const project = "startDate" in entity;
    const linked = project ? tasks.filter(task => task.projectId === entity.id && task.status !== "canceled") : [];
    const done = linked.filter(task => task.status === "done").length;
    const progress = project ? linked.length ? Math.round(done / linked.length * 100) : 0 : entity.manualProgress;
    return <article className="panel entity-card" key={entity.id}><div className="panel-heading"><span className="outline-label">{project ? projectStatus[entity.status] : goalStatus[entity.status]}</span><span className="muted">{options.areas.find(area => area.id === entity.areaId)?.name}</span></div><h2><Link href={`/${kind}/${entity.id}`}>{entity.title}</Link></h2>{entity.description && <p className="panel-copy">{entity.description}</p>}<div className="entity-progress"><progress value={progress} max={100} aria-label={project ? "Tarefas concluídas do projeto" : "Progresso informado da meta"} /><span>{project ? `${done} de ${linked.length} tarefas` : `${progress}% informado`}</span></div><div className="entity-footer"><span>{entity.dueDate ? `Prazo: ${entity.dueDate.split("-").reverse().join("/")}` : "Sem prazo definido"}</span><Link className="text-link" href={`/${kind}/${entity.id}`}>Abrir {project ? "projeto" : "meta"}</Link></div></article>;
  }) : <section className="panel"><div className="heading-with-help"><h2>{kind === "goals" ? "Nenhuma meta" : "Nenhum projeto"}</h2><ContextHelp label="Como funciona">Cadastre o primeiro no formulário.</ContextHelp></div></section>}</section><section className="panel planning-panel"><h2>{kind === "goals" ? "Nova meta" : "Novo projeto"}</h2>{kind === "goals" ? <GoalForm options={options} /> : <ProjectForm options={options} />}</section></div><p className="record-management-link"><RemovalLink kind={kind === "goals" ? "goal" : "project"} /></p></>;
}
