import { z } from "zod";
import { projectStatuses, type ProjectStatus } from "./domain";
export type ProjectQuery = Record<string,string|string[]|undefined>;
export type ProjectFilters = { view:"cards"|"list"|"board"; q:string; area:string; status:"all"|ProjectStatus };
export function projectFilters(query: ProjectQuery) {
  const read=(key:string)=>typeof query[key]==="string" ? query[key] as string : "";
  const view=read("view"),status=read("status"),area=read("area");
  return { value:{view:view==="list"||view==="board"?view:"cards",q:read("q").trim().slice(0,160),area,status:projectStatuses.find(value=>value===status)??"all"} as ProjectFilters, error:area&&!z.uuid().safeParse(area).success?"Área inválida. Limpe os filtros para continuar.":"" };
}
export function projectQuery(filters: ProjectFilters, patch: Partial<ProjectFilters>={}) {
  const f={...filters,...patch},query=new URLSearchParams({view:f.view});
  if(f.q)query.set("q",f.q);if(f.area)query.set("area",f.area);if(f.status!=="all")query.set("status",f.status);
  return query.toString();
}
const normalize=(value:string)=>value.normalize("NFKD").replace(/\p{M}/gu,"").toLocaleLowerCase("pt-BR");
type Project = {id:string;areaId:string;title:string;description:string|null;status:ProjectStatus;startDate:string|null;dueDate:string|null;version:number};
export function projectOverview<T extends Project>(projects:T[],tasks:{projectId:string|null;status:string}[],filters:ProjectFilters) {
  const counts=new Map<string,{total:number;done:number}>();
  for(const task of tasks)if(task.projectId&&task.status!=="canceled") { const count=counts.get(task.projectId)??{total:0,done:0};count.total++;if(task.status==="done")count.done++;counts.set(task.projectId,count); }
  const needle=normalize(filters.q);
  return projects.filter(project=>(!filters.area||project.areaId===filters.area)&&(filters.status==="all"||project.status===filters.status)&&(!needle||normalize(`${project.title} ${project.description??""}`).includes(needle))).map(project=>{const count=counts.get(project.id)??{total:0,done:0};return {...project,...count,progress:count.total?Math.round(count.done/count.total*100):0};});
}
