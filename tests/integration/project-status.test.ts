import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { changeProjectStatus } from "../../src/features/planning/repository";

test("project status: private versioned moves preserve task states, dates and all goal links",async()=>{
  const url=new URL(process.env.DATABASE_URL||"http://invalid");assert.ok(["localhost","127.0.0.1"].includes(url.hostname)&&url.pathname.endsWith("_test"));
  const client=await mysql.createConnection({uri:url.toString(),timezone:"Z"}),db=drizzle({client,schema:s,mode:"default"});
  const owner=randomUUID(),other=randomUUID(),area=randomUUID(),id=randomUUID(),task=randomUUID(),goal=randomUUID(),archivedGoal=randomUUID();
  try {
    await migrate(db,{migrationsFolder:"db/migrations"});
    await db.insert(s.user).values([owner,other].map(id=>({id,name:"Project status test",email:`${id}@example.com`,emailVerified:true})));
    await db.insert(s.areas).values({id:area,userId:owner,code:"business",name:"Business",sortOrder:0});
    await db.insert(s.goals).values([{id:goal,userId:owner,areaId:area,title:"Active goal"},{id:archivedGoal,userId:owner,areaId:area,title:"Archived goal",archivedAt:new Date()}]);
    await db.insert(s.projects).values({id,userId:owner,areaId:area,title:"Original",description:"Preserved",status:"planned",startDate:"2026-12-01",dueDate:"2026-12-31"});
    await db.insert(s.projectGoals).values([goal,archivedGoal].map(goalId=>({userId:owner,projectId:id,goalId})));
    await db.insert(s.tasks).values({id:task,userId:owner,projectId:id,title:"Pending task",status:"todo",scheduledDate:"2026-12-10"});
    await assert.rejects(changeProjectStatus(db,other,{id,expectedVersion:1,status:"completed"}));
    const attempts=await Promise.allSettled(["in_progress","paused"].map(status=>changeProjectStatus(db,owner,{id,expectedVersion:1,status:status as "in_progress"|"paused"})));
    assert.equal(attempts.filter(result=>result.status==="fulfilled").length,1);
    await assert.rejects(changeProjectStatus(db,owner,{id,expectedVersion:1,status:"completed"}),/mudou/);
    await changeProjectStatus(db,owner,{id,expectedVersion:2,status:"completed"});
    await changeProjectStatus(db,owner,{id,expectedVersion:3,status:"completed"});
    const row=(await db.select().from(s.projects).where(eq(s.projects.id,id)))[0];
    assert.equal(row.version,3);assert.equal(row.title,"Original");assert.equal(row.description,"Preserved");assert.equal(row.areaId,area);assert.equal(row.startDate,"2026-12-01");assert.equal(row.dueDate,"2026-12-31");assert.equal(row.status,"completed");
    const pending=(await db.select().from(s.tasks).where(eq(s.tasks.id,task)))[0];assert.equal(pending.status,"todo");assert.equal(pending.scheduledDate,"2026-12-10");assert.equal(pending.projectId,id);
    assert.equal((await db.select().from(s.projectGoals).where(eq(s.projectGoals.projectId,id))).length,2);
    await db.update(s.projects).set({archivedAt:new Date(),version:4}).where(eq(s.projects.id,id));
    await assert.rejects(changeProjectStatus(db,owner,{id,expectedVersion:4,status:"in_progress"}));
  } finally {
    for(const table of [s.tasks,s.projectGoals,s.projects,s.goals,s.areas])await db.delete(table).where(eq(table.userId,owner));
    for(const id of [owner,other])await db.delete(s.user).where(eq(s.user.id,id));await client.end();
  }
});
