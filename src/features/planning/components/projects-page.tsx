import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader, PageHeader } from "@/components/ui/headings";
import Link from "next/link";
import { FolderKanban,List,Columns3,Search } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { dailyContext } from "@/features/daily/context";
import { listTasks } from "@/features/daily/repository";
import { planningOptions } from "../repository";
import { projectFilters,projectOverview,projectQuery,type ProjectQuery } from "../project-views";
import { projectStatuses,projectStatusLabels } from "../domain";
import { ProjectForm } from "./forms";
import { ProjectStatusForm } from "./project-status-form";

export async function ProjectsPage({query={}}:{query?:ProjectQuery}) {
  const {db,userId,today}=await dailyContext();
  const [options,tasks]=await Promise.all([planningOptions(db,userId),listTasks(db,userId)]);
  const parsed=projectFilters(query),filters=parsed.value;
  const error=parsed.error||(filters.area&&!options.areas.some(area=>area.id===filters.area)?"Área indisponível. Limpe os filtros para continuar.":"");
  const projects=error?[]:projectOverview(options.projects,tasks,filters);
  const areaName=(id:string)=>options.areas.find(area=>area.id===id)?.name??"";
  const newLink=`/projects?${projectQuery(filters,{view:"cards"})}#new-project`;
  const tone=(status:typeof projectStatuses[number])=>status==="completed"?"success":status==="paused"||status==="planned"?"warning":undefined;
  function deadline(project:typeof projects[number]) {
    const overdue=!!project.dueDate&&project.dueDate<today&&project.status!=="completed";
    return <span className={overdue?"status-tone":"muted"} data-tone={overdue?"danger":undefined}>{project.dueDate?`${overdue?"Prazo vencido: ":"Prazo: "}${project.dueDate.split("-").reverse().join("/")}`:"Sem prazo definido"}</span>;
  }
  function summary(project:typeof projects[number],board=false) {
    const Heading=board?"h3":"h2";
    return <article className={board?"board-card project-board-card":"panel entity-card"} key={project.id}><PanelHeader><span className="status-tone" data-tone={tone(project.status)}>{projectStatusLabels[project.status]}</span><span className="muted">{areaName(project.areaId)}</span></PanelHeader><Heading><Link href={`/projects/${project.id}`}>{project.title}</Link></Heading>{!board&&project.description&&<p className="panel-copy">{project.description}</p>}<div className="entity-progress"><progress value={project.progress} max={100} aria-label={`Tarefas concluídas de ${project.title}`}/><span>{project.done} de {project.total} tarefas</span></div><div className="entity-footer">{deadline(project)}</div>{board&&<ProjectStatusForm key={project.version} project={project}/>}<ActionLink  href={`/projects/${project.id}`}>Abrir projeto</ActionLink></article>;
  }
  const results=<section className="projects-results" aria-label="Projetos encontrados">{error?<p role="alert" className="form-error">{error}</p>:<p className="task-filter-result" role="status">{projects.length} {projects.length===1?"projeto encontrado":"projetos encontrados"}</p>}{!projects.length?<section className="panel"><h2>Nenhum projeto neste filtro.</h2>{!error&&<ActionLink  href={newLink}>Criar projeto</ActionLink>}</section>:filters.view==="cards"?<div className="entity-grid">{projects.map(project=>summary(project))}</div>:filters.view==="list"?<ul className="project-list">{projects.map(project=><li className="panel" key={project.id}><div><h2><Link href={`/projects/${project.id}`}>{project.title}</Link></h2><span className="muted">{areaName(project.areaId)} · {project.done} de {project.total} tarefas</span></div><div className="project-list-meta"><span className="status-tone" data-tone={tone(project.status)}>{projectStatusLabels[project.status]}</span>{deadline(project)}<ActionLink  href={`/projects/${project.id}`}>Abrir projeto</ActionLink></div></li>)}</ul>:<div className="task-board project-board" role="region" aria-label="Quadro de projetos" tabIndex={0}>{projectStatuses.map(status=>{const rows=projects.filter(project=>project.status===status);return <section className="board-column" key={status} aria-label={projectStatusLabels[status]} data-status={status}><div className="board-column-heading"><h2>{projectStatusLabels[status]}</h2><span>{rows.length}</span></div>{rows.length?<div className="project-board-cards">{rows.map(project=>summary(project,true))}</div>:<p className="board-empty">Nenhum projeto.</p>}</section>;})}</div>}</section>;
  return <><PageHeader><h1>Projetos</h1><ActionLink indicator={false}  variant="primary" href={newLink}>Novo projeto</ActionLink></PageHeader><div className="project-toolbar"><nav className="view-switch" aria-label="Visualização dos projetos">{([{view:"cards",label:"Cards",Icon:FolderKanban},{view:"list",label:"Lista",Icon:List},{view:"board",label:"Quadro",Icon:Columns3}]as const).map(({view,label,Icon})=><Link key={view} href={`/projects?${projectQuery(filters,{view})}`} aria-current={filters.view===view?"page":undefined}><Icon size={16} aria-hidden="true"/>{label}</Link>)}</nav><ContextHelp label="Visualizações de projetos">Cada cartão do quadro é um projeto, com as mesmas tarefas e vínculos do detalhe. Use Mover para alterar somente o status. Concluir um projeto não conclui tarefas automaticamente; a barra mostra tarefas concluídas, independentemente do status do projeto. Projetos podem ficar sem prazo. Arquivados ficam fora destas visualizações.</ContextHelp></div>
    <form action="/projects" className="entry-form project-filters" aria-label="Filtrar projetos"><input type="hidden" name="view" value={filters.view}/><label>Buscar projetos<input type="search" name="q" maxLength={160} defaultValue={filters.q} placeholder="Título ou descrição…"/></label><label>Área<select name="area" defaultValue={filters.area}><option value="">Todas as áreas</option>{options.areas.map(area=><option key={area.id} value={area.id}>{area.name}{area.archivedAt?" (arquivada)":""}</option>)}</select></label><label>Status<select name="status" defaultValue={filters.status}><option value="all">Todos os status</option>{projectStatuses.map(status=><option key={status} value={status}>{projectStatusLabels[status]}</option>)}</select></label><button className="button quiet"><Search size={16} aria-hidden="true"/>Filtrar</button>{(filters.q||filters.area||filters.status!=="all")&&<ActionLink  href={`/projects?view=${filters.view}`}>Limpar filtros</ActionLink>}</form>
    {filters.view==="cards"?<div className="daily-grid">{results}<section className="panel planning-panel" id="new-project"><h2>Novo projeto</h2><ProjectForm options={options} defaultAreaId={options.areas.some(area=>area.id===filters.area&&!area.archivedAt)?filters.area:undefined}/></section></div>:results}<p className="record-management-link"><RemovalLink kind="project"/></p></>;
}
