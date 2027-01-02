import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { issueAgentToken, revokeAgentToken } from "../../src/features/agents-api/auth";
import { handleGuideHabits } from "../../src/features/agents-api/guide-habits";
import { dispatchResource } from "../../src/features/agents-api/resources";
import { todayIn } from "../../src/features/daily/domain";

test("phase 2: daily closure and habit log, scopes, replay and owner boundaries", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.ok(["localhost","127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const pool = mysql.createPool({ uri:url.toString(),timezone:"Z" });
  const db = drizzle({client:pool,schema:s,mode:"default"});
  const owner = randomUUID(), other = randomUUID(), today = todayIn("America/Sao_Paulo");
  const request = (token:string, method:string, body?:unknown, key=randomUUID()) => new Request("https://pepuos.com/api/v1/test",{method,headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json","Idempotency-Key":key},...(body===undefined?{}:{body:JSON.stringify(body)})});
  try {
    await migrate(db,{migrationsFolder:"db/migrations"});
    await db.insert(s.user).values([owner,other].map(id=>({id,name:"Test",email:`${id}@example.com`,emailVerified:true})));
    await db.insert(s.preferences).values([{userId:owner},{userId:other}]);
    const read = await issueAgentToken(db,owner,{name:"Read",days:7,canWrite:false});
    const write = await issueAgentToken(db,owner,{name:"Write",days:7,canWrite:true,canReadJournal:true});
    const foreign = await issueAgentToken(db,other,{name:"Other",days:7,canWrite:true});
    const area = await dispatchResource(db,request(write.token,"POST",{id:"",expectedVersion:0,name:"Test area",description:"",position:1}),"areas");
    assert.equal(area.status,200);
    const areaId = (await area.json()).data.id;
    const habitPayload = {name:"Walk",areaId,frequency:"daily",weekdays:[],target:"1",unit:"vez",recordingMode:"check"};
    const habit = await dispatchResource(db,request(write.token,"POST",habitPayload),"habits");
    assert.equal(habit.status,200);
    const id = (await habit.json()).data.id;
    const log = {date:today,quantity:"1",expectedVersion:0}, key=randomUUID();
    assert.equal((await handleGuideHabits(db,request(read.token,"POST",log),"habits",id)).status,403);
    assert.equal((await handleGuideHabits(db,request(foreign.token,"POST",log),"habits",id)).status,404);
    assert.equal((await handleGuideHabits(db,request(write.token,"POST",log,key),"habits",id)).status,200);
    const replay = await handleGuideHabits(db,request(write.token,"POST",log,key),"habits",id);
    assert.equal(replay.headers.get("Idempotency-Replayed"),"true");
    const close = {id:"",startsOn:today,endsOn:today,expectedVersion:0,wins:"Done",challenges:"",lessons:"",nextSteps:""};
    assert.equal((await handleGuideHabits(db,request(write.token,"POST",close),"guide","close","complete")).status,200);
    const guide = await (await handleGuideHabits(db,request(read.token,"GET"),"guide")).json();
    assert.equal(guide.data.stages.find((entry:{key:string})=>entry.key==="close").state,"success");
    assert.equal(guide.data.closure.answers,undefined);
    assert.equal((await dispatchResource(db,request(write.token,"GET"),"finance/accounts")).status,403);
    assert.equal((await dispatchResource(db,request(read.token,"GET"),"journal")).status,403);
    const audit = await db.select().from(s.agentAudit).where(eq(s.agentAudit.userId,owner));
    assert.equal(audit.length,4);
    await revokeAgentToken(db,owner,write.id);
    assert.equal((await dispatchResource(db,request(write.token,"GET"),"areas")).status,401);
  } finally {
    try {
      await db.delete(s.habitLogs).where(eq(s.habitLogs.userId,owner));
      await db.delete(s.habitSchedules).where(eq(s.habitSchedules.userId,owner));
      await db.delete(s.habits).where(eq(s.habits.userId,owner));
      await db.delete(s.reviewEvents).where(eq(s.reviewEvents.userId,owner));
      await db.delete(s.reviews).where(eq(s.reviews.userId,owner));
      await db.delete(s.areas).where(eq(s.areas.userId,owner));
      await db.delete(s.user).where(eq(s.user.id,owner));
      await db.delete(s.user).where(eq(s.user.id,other));
    } finally { await pool.end(); }
  }
});
