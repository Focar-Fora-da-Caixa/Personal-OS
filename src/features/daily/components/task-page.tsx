import { FormMessage } from "@/components/ui/form-message";
import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { asc, eq } from "drizzle-orm";
import { areas, projects } from "@/lib/db/schema";
import { filterTasks, parseTaskFilters, taskFilterQuery, type TaskQuery } from "../task-filters";
import { TaskFilterForm } from "./task-filters";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { ViewSwitch } from "@/components/views/view-switch";
import { TaskBoard } from "./task-board";
import { dailyContext } from "../context";
import { listTasks } from "../repository";
import { CaptureForm } from "./forms";
import { TaskList } from "./views";

export async function TasksPage({ inbox, query = {} }: { inbox: boolean; query?: TaskQuery }) {
  const { db, userId, today } = await dailyContext();
  const [all, areaOptions, projectOptions] = await Promise.all([
    listTasks(db, userId),
    inbox ? Promise.resolve([]) : db.select().from(areas).where(eq(areas.userId,userId)).orderBy(asc(areas.sortOrder)),
    inbox ? Promise.resolve([]) : db.select().from(projects).where(eq(projects.userId,userId)).orderBy(asc(projects.title)),
  ]);
  const parsed = parseTaskFilters(query), filters = parsed.value;
  let error = parsed.error;
  if ((filters.area && filters.area !== "none" && !areaOptions.some(area => area.id === filters.area)) || (filters.project && filters.project !== "none" && !projectOptions.some(project => project.id === filters.project))) error = "Área ou projeto indisponível. Limpe os filtros para continuar.";
  const selected = filters.filter, selectedView = !inbox ? filters.view : "list";
  const tasks = inbox ? all.filter(task => task.status === "inbox") : error ? [] : filterTasks(all,projectOptions,filters,today);
  return <><PageHeader><div><h1>{inbox ? "Inbox" : "Tarefas"}</h1></div><ActionLink indicator={false} href="/daily" >Planejar o dia</ActionLink></PageHeader><Panel><PanelHeader><h2>{inbox ? "Captura rápida" : selectedView === "board" ? "Quadro de tarefas" : "Lista de tarefas"}</h2><ActionLink  href="/tasks/recurring">Tarefas recorrentes</ActionLink></PanelHeader><CaptureForm />{!inbox && <div className="task-toolbar"><ViewSwitch path="/tasks" view={selectedView} filter={selected} query={taskFilterQuery(filters)} /><nav className="filter-tabs" aria-label="Filtrar tarefas">{[["open", "Em aberto"], ["done", "Concluídas"], ["all", "Todas"]].map(([value, label]) => <Link key={value} aria-current={selected === value ? "page" : undefined} href={`/tasks?${taskFilterQuery(filters,{ filter:value as typeof selected, status:"any" })}`}>{label}</Link>)}</nav></div>}{!inbox && <><TaskFilterForm key={taskFilterQuery(filters)} filters={filters} areas={areaOptions.map(area => ({ id:area.id, name:area.name, archived:!!area.archivedAt }))} projects={projectOptions.map(project => ({ id:project.id, name:project.title, archived:!!project.archivedAt }))} />{error ? <FormMessage tone="error" role="alert">{error}</FormMessage> : <p className="task-filter-result" role="status">{tasks.length} {tasks.length === 1 ? "tarefa encontrada" : "tarefas encontradas"}</p>}</>}{selectedView === "board" ? <TaskBoard tasks={tasks} today={today} filter={selected} /> : <TaskList tasks={tasks} today={today} empty={inbox ? "Inbox vazio. Capture uma tarefa quando precisar." : "Nenhuma tarefa neste filtro."} />}</Panel><p className="record-management-link"><RemovalLink kind="task" /></p></>;
}
