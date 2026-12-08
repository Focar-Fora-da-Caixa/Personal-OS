import assert from "node:assert/strict";
import test from "node:test";
import { filterTasks, parseTaskFilters, taskFilterQuery } from "../../src/features/daily/task-filters";
const area = "11111111-1111-4111-8111-111111111111", project = "22222222-2222-4222-8222-222222222222";
const defaults = () => parseTaskFilters({}).value;
const base = { id: "task", title: "Ação 100%", description: "Observação pessoal", status: "todo", scheduledDate: "2026-12-08", areaId: null, projectId: null };
test("task filters: safe query defaults, invalid IDs/dates, exact statuses and preserved URLs", () => {
  assert.equal(parseTaskFilters({ q: ["a","b"], filter:"invalid", view:"invalid" }).value.q, "");
  assert.equal(parseTaskFilters({ status:"canceled", filter:"open" }).value.filter, "all");
  assert.ok(parseTaskFilters({ area:"invalid" }).error);
  for (const input of [{ period:"range" }, { period:"range", from:"2026-02-30" }, { period:"range", from:"2026-12-09", to:"2026-12-08" }]) assert.ok(parseTaskFilters(input).error);
  assert.equal(parseTaskFilters({period:"range",to:"2026-12-08"}).error, "");
  assert.equal(parseTaskFilters({period:"today",from:"2026-02-30"}).value.from, "");
  const filters = { ...defaults(), q:"Ação & teste", area, project, period:"range" as const, from:"2026-12-01", to:"2026-12-08" };
  const query = taskFilterQuery(filters,{view:"board"});
  assert.equal(new URLSearchParams(query).get("q"), "Ação & teste");
  assert.deepEqual(parseTaskFilters(Object.fromEntries(new URLSearchParams(query))).value, {...filters,view:"board"});
});
test("task filters: areas include direct and live-project membership once, with literal search", () => {
  const projects = [{ id:project,areaId:area,archivedAt:null }];
  const tasks = [{...base,id:"direct",areaId:area}, {...base,id:"via-project",projectId:project}, {...base,id:"both",areaId:area,projectId:project}, {...base,id:"none"}];
  assert.equal(filterTasks(tasks,projects,{...defaults(),area},"2026-12-08").length,3);
  assert.deepEqual(filterTasks(tasks,projects,{...defaults(),area:"none"},"2026-12-08").map(t=>t.id),["none"]);
  assert.equal(filterTasks(tasks,[{...projects[0],archivedAt:new Date()}],{...defaults(),area},"2026-12-08").length,2);
  assert.equal(filterTasks(tasks,projects,{...defaults(),project},"2026-12-08").length,2);
  assert.equal(filterTasks(tasks,projects,{...defaults(),project:"none"},"2026-12-08").length,2);
  assert.equal(filterTasks(tasks,projects,{...defaults(),q:"acao 100%"},"2026-12-08").length,4);
  assert.equal(filterTasks(tasks,projects,{...defaults(),q:"observacao"},"2026-12-08").length,4);
  assert.equal(filterTasks(tasks,projects,{...defaults(),q:"100_"},"2026-12-08").length,0);
});
test("task filters: overdue means open; seven days includes today; exact and undated ranges", () => {
  const tasks = [
    {...base,id:"past",scheduledDate:"2026-12-07"}, {...base,id:"done",status:"done",scheduledDate:"2026-12-07"},
    {...base,id:"canceled",status:"canceled",scheduledDate:"2026-12-07"}, {...base,id:"today"},
    {...base,id:"six",scheduledDate:"2026-12-14"}, {...base,id:"seven",scheduledDate:"2026-12-15"}, {...base,id:"undated",scheduledDate:null},
  ];
  const match = (patch: Partial<ReturnType<typeof defaults>>) => filterTasks(tasks,[],{...defaults(),...patch},"2026-12-08").map(t=>t.id);
  assert.deepEqual(match({filter:"all",period:"overdue"}),["past"]);
  assert.deepEqual(match({period:"today"}),["today"]);
  assert.deepEqual(match({period:"week"}),["today","six"]);
  assert.deepEqual(match({period:"undated"}),["undated"]);
  assert.deepEqual(match({period:"range",from:"2026-12-08",to:"2026-12-14"}),["today","six"]);
  assert.deepEqual(match({filter:"all",status:"canceled"}),["canceled"]);
  assert.deepEqual(match({filter:"done"}),["done"]);
});
