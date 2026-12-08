import { z } from "zod";
import { civilDate, shiftDate } from "./domain";
export type TaskQuery = Record<string, string | string[] | undefined>;
export const taskPeriods = { all: "Qualquer data", overdue: "Atrasadas", today: "Hoje", week: "Próximos 7 dias", undated: "Sem data", range: "Intervalo" };
export const taskStatuses = { any: "Qualquer status", inbox: "Inbox", todo: "A fazer", in_progress: "Em andamento", done: "Concluída", canceled: "Cancelada" };
export type TaskFilters = { filter: "open" | "done" | "all"; view: "list" | "board"; q: string; area: string; project: string; period: keyof typeof taskPeriods; status: keyof typeof taskStatuses; from: string; to: string };
const text = (query: TaskQuery, key: string) => typeof query[key] === "string" ? query[key] as string : "";
export function parseTaskFilters(query: TaskQuery) {
  const group = text(query, "filter"), period = text(query, "period"), status = text(query, "status");
  const value: TaskFilters = { filter: group === "done" || group === "all" ? group : "open", view: text(query, "view") === "board" ? "board" : "list", q: text(query, "q").trim().slice(0,160), area: text(query,"area"), project: text(query,"project"), period: Object.hasOwn(taskPeriods,period) ? period as TaskFilters["period"] : "all", status: Object.hasOwn(taskStatuses,status) ? status as TaskFilters["status"] : "any", from: text(query,"from"), to: text(query,"to") };
  if (value.status !== "any") value.filter = "all";
  let error = "";
  if ([value.area,value.project].some(id => id && id !== "none" && !z.uuid().safeParse(id).success)) error = "Área ou projeto inválido. Limpe os filtros para continuar.";
  if (value.period !== "range") { value.from = ""; value.to = ""; }
  else if ((!value.from && !value.to) || (value.from && !civilDate.safeParse(value.from).success) || (value.to && !civilDate.safeParse(value.to).success) || (value.from && value.to && value.from > value.to)) error = "Confira o intervalo de datas. Informe ao menos uma data e mantenha o início antes do fim.";
  return { value, error };
}
export function taskFilterQuery(filters: TaskFilters, patch: Partial<TaskFilters> = {}) {
  const merged = { ...filters, ...patch };
  const query = new URLSearchParams({ filter: merged.filter, view: merged.view });
  for (const key of ["q", "area", "project", "period", "status", "from", "to"] as const) if (merged[key] && merged[key] !== "all" && merged[key] !== "any") query.set(key,merged[key]);
  return query.toString();
}
export function hasTaskFilters(filters: TaskFilters) { return !!(filters.q || filters.area || filters.project || filters.period !== "all" || filters.status !== "any"); }
const normalize = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("pt-BR");
type Task = { title: string; description: string | null; status: string; areaId: string | null; projectId: string | null; scheduledDate: string | null };
type Project = { id: string; areaId: string; archivedAt: Date | null };
export function filterTasks<T extends Task>(tasks: T[], projects: Project[], filters: TaskFilters, today: string) {
  const projectById = new Map(projects.map(project => [project.id,project]));
  const needle = normalize(filters.q);
  return tasks.filter(task => {
    if (filters.status !== "any" ? task.status !== filters.status : filters.filter === "done" ? task.status !== "done" : filters.filter === "open" && ["done","canceled"].includes(task.status)) return false;
    if (filters.q && !normalize(`${task.title} ${task.description ?? ""}`).includes(needle)) return false;
    const project = task.projectId ? projectById.get(task.projectId) : undefined;
    if (filters.area === "none" ? !!task.areaId || !!(project && !project.archivedAt) : filters.area && task.areaId !== filters.area && (!project || project.archivedAt || project.areaId !== filters.area)) return false;
    if (filters.project === "none" ? !!task.projectId : filters.project && task.projectId !== filters.project) return false;
    const date = task.scheduledDate;
    if (filters.period === "overdue" && (!date || date >= today || ["done","canceled"].includes(task.status))) return false;
    if (filters.period === "today" && date !== today) return false;
    if (filters.period === "week" && (!date || date < today || date > shiftDate(today,6))) return false;
    if (filters.period === "undated" && date) return false;
    if (filters.period === "range" && (!date || (filters.from && date < filters.from) || (filters.to && date > filters.to))) return false;
    return true;
  });
}
