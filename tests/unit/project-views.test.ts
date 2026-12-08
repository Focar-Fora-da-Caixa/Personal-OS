import assert from "node:assert/strict";
import test from "node:test";
import { projectFilters,projectOverview,projectQuery } from "../../src/features/planning/project-views";
import { projectStatusInput } from "../../src/features/planning/domain";
const id="11111111-1111-4111-8111-111111111111",area="22222222-2222-4222-8222-222222222222";
const project={id,areaId:area,title:"Ação 100%",description:"Site de conteúdo",status:"in_progress" as const,startDate:null,dueDate:null,version:1};
test("project views: safe filters, literal search, areas and preserved links",()=>{
  assert.equal(projectFilters({view:"invalid",q:["a","b"]}).value.view,"cards");
  assert.equal(projectFilters({q:["a","b"]}).value.q,"");assert.ok(projectFilters({area:"invalid"}).error);
  const filters=projectFilters({view:"board",q:"conteudo",area,status:"in_progress"}).value;
  assert.equal(projectOverview([project],[],filters).length,1);
  assert.equal(projectOverview([project],[],{...filters,q:"100_"}).length,0);
  assert.equal(projectOverview([project],[],{...filters,status:"completed"}).length,0);
  const query=projectQuery(filters,{view:"list"});assert.deepEqual(projectFilters(Object.fromEntries(new URLSearchParams(query))).value,{...filters,view:"list"});
});
test("project progress counts linked tasks only and never fabricates completion or dates",()=>{
  const filters=projectFilters({}).value;
  const rows=projectOverview([project,{...project,id:"empty",status:"completed"}], [{projectId:id,status:"done"},{projectId:id,status:"todo"},{projectId:id,status:"canceled"},{projectId:null,status:"done"},{projectId:"other",status:"done"}],filters);
  assert.equal(rows[0].total,2);assert.equal(rows[0].done,1);assert.equal(rows[0].progress,50);assert.equal(rows[0].dueDate,null);
  assert.equal(rows[1].status,"completed");assert.equal(rows[1].progress,0);assert.equal(rows[1].total,0);
});
test("project moves accept only identity, version and supported status",()=>{
  const input=projectStatusInput.parse({id,expectedVersion:"1",status:"completed",title:"Tampered",goalIds:[]});
  assert.equal(Object.hasOwn(input,"title"),false);assert.equal(Object.hasOwn(input,"goalIds"),false);
  assert.equal(projectStatusInput.safeParse({id,expectedVersion:0,status:"completed"}).success,false);
  assert.equal(projectStatusInput.safeParse({id,expectedVersion:1,status:"deleted"}).success,false);
});
