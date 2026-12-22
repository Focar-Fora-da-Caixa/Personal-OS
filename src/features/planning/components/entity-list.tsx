import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { measurementSummary } from "../goal-measurement";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { ProjectsPage } from "./projects-page";
import type { ProjectQuery } from "../project-views";
import { projectStatusLabels } from "../domain";
import { planningOptions } from "../repository";
import { GoalForm } from "./forms";

export const goalStatus = { planned: "Planejada", active: "Ativa", paused: "Pausada", completed: "Concluída", canceled: "Cancelada" };
export const projectStatus = projectStatusLabels;
export async function EntityList({ kind, query }: { kind: "projects" | "goals"; query?: ProjectQuery }) {
  if (kind === "projects") return <ProjectsPage query={query} />;
  const { db, userId } = await dailyContext();
  const options = await planningOptions(db, userId);
  const entities = options.goals;
  return <><PageHeader><div><h1>Metas</h1></div></PageHeader><div className="daily-grid"><section className="entity-grid">{entities.length ? entities.map(entity => {
    const progress = entity.manualProgress;
    return <Panel as="article" className="entity-card" key={entity.id}><PanelHeader><span className="outline-label">{goalStatus[entity.status]}</span><span className="muted">{options.areas.find(area => area.id === entity.areaId)?.name}</span></PanelHeader><h2><Link href={`/${kind}/${entity.id}`}>{entity.title}</Link></h2>{entity.description && <p className="panel-copy">{entity.description}</p>}<div className="entity-progress"><progress value={progress} max={100} aria-label={entity.measurementType==="manual"?"Progresso informado da meta":"Progresso calculado da meta"} /><span>{`${progress}% ${entity.measurementType==="manual"?"informado":"calculado"}`}</span></div>{entity.measurementType!=="manual"&&<p className="field-help">{measurementSummary(entity)}</p>}<div className="entity-footer"><span>{entity.dueDate ? `Prazo: ${entity.dueDate.split("-").reverse().join("/")}` : "Sem prazo definido"}</span><ActionLink  href={`/${kind}/${entity.id}`}>Abrir meta</ActionLink></div></Panel>;
  }) : <Panel><div className="heading-with-help"><h2>Nenhuma meta</h2><ContextHelp label="Como funciona">Cadastre o primeiro no formulário.</ContextHelp></div></Panel>}</section><Panel className="planning-panel"><h2>Nova meta</h2><GoalForm options={options} /></Panel></div><p className="record-management-link"><RemovalLink kind="goal" /></p></>;
}
