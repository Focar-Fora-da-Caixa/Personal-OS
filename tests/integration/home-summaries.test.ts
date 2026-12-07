import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { defaultHomeLayout } from "../../src/features/home/domain";
import { readHomeData } from "../../src/features/home/repository";

test("Home summaries: opt-in queries, exact ledger source, account privacy and weekly eligibility", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid"); assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 3 }), queries: string[] = [];
  const db = drizzle({ client, schema: s, mode: "default", logger: { logQuery(query) { queries.push(query); } } });
  const owners = [randomUUID(), randomUUID()], accounts = [randomUUID(), randomUUID()], categories = [randomUUID(), randomUUID()], plans = [randomUUID(), randomUUID()], tasks = [randomUUID(), randomUUID(), randomUUID()];
  let seeded = false;
  const enabled = { ...defaultHomeLayout(), widgets: defaultHomeLayout().widgets.map(widget => ({ ...widget, visible: ["finance", "weekly"].includes(widget.id) })) };
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values(owners.map(id => ({ id, name: "Summary", email: id + "@example.com", emailVerified: true }))); seeded = true;
    for (const [index, userId] of owners.entries()) {
      await db.insert(s.financeAccounts).values({ id: accounts[index], userId, name: "Conta", kind: "checking", openingDate: "2026-01-01", openingBalanceMinor: "0" });
      await db.insert(s.financeCategories).values({ id: categories[index], userId, name: "Categoria", kind: "income" });
      await db.insert(s.weeklyPlans).values({ id: plans[index], userId, startsOn: "2026-12-06", endsOn: "2026-12-12", weekStartsOn: 0, notes: index ? "Outra conta" : "Foco privado da semana" });
    }
    const expenseCategory = randomUUID(); await db.insert(s.financeCategories).values({ id: expenseCategory, userId: owners[0], name: "Despesa", kind: "expense" });
    const entry = { id: randomUUID(), userId: owners[0], accountId: accounts[0], categoryId: categories[0], description: "Entrada", kind: "income" as const, status: "settled" as const, occurredOn: "2026-12-01", settledOn: "2026-12-01", amountMinor: "10001" };
    await db.insert(s.financeTransactions).values([
      entry,
      { ...entry, id: randomUUID(), kind: "expense", categoryId: expenseCategory, amountMinor: "3002" },
      { ...entry, id: randomUUID(), status: "planned", settledOn: null, amountMinor: "8000" },
      { ...entry, id: randomUUID(), status: "void", amountMinor: "999999" },
      { ...entry, id: randomUUID(), settledOn: "2026-12-08", amountMinor: "999999" },
      { ...entry, id: randomUUID(), settledOn: "2026-11-30", amountMinor: "999999" },
      { ...entry, id: randomUUID(), userId: owners[1], accountId: accounts[1], categoryId: categories[1], amountMinor: "999999" },
    ]);
    await db.insert(s.tasks).values([
      { id: tasks[0], userId: owners[0], title: "Primeira", status: "done", scheduledDate: "2026-12-07", completedAt: new Date("2026-12-07T15:00:00Z") },
      { id: tasks[1], userId: owners[0], title: "Segunda", status: "todo", scheduledDate: "2026-12-08" },
      { id: tasks[2], userId: owners[0], title: "Fora da semana", status: "todo", scheduledDate: "2026-12-20" },
    ]);
    await db.insert(s.weeklyPriorities).values(tasks.map((taskId, index) => ({ userId: owners[0], planId: plans[0], taskId, slot: index + 1 })));
    await db.insert(s.googleSheetBindings).values({ userId: owners[0], spreadsheetId: "never-read-google", title: "Planilha", sheetId: 0, sheetTitle: "Dados" });
    const data = await readHomeData(db, owners[0], "2026-12-07", "America/Sao_Paulo", enabled, 0);
    assert.equal(data.financial!.income, "10001"); assert.equal(data.financial!.expense, "3002"); assert.equal(data.financial!.net, "6999"); assert.equal(data.financial!.plannedIncome, "8000");
    assert.equal(data.sheetAvailable, true);
    assert.equal(data.weekly!.startsOn, "2026-12-06"); assert.equal(data.weekly!.plan!.notes, "Foco privado da semana"); assert.deepEqual(data.weekly!.tasks.map(task => task.id), tasks.slice(0, 2));
    assert.equal(queries.filter(query => /from .tasks./i.test(query)).length, 1);
    await db.update(s.tasks).set({ archivedAt: new Date() }).where(eq(s.tasks.id, tasks[0]));
    await db.update(s.tasks).set({ status: "canceled" }).where(eq(s.tasks.id, tasks[1]));
    const filtered = await readHomeData(db, owners[0], "2026-12-07", "America/Sao_Paulo", enabled, 0); assert.equal(filtered.weekly!.tasks.length, 0);
    const other = await readHomeData(db, owners[1], "2026-12-07", "America/Sao_Paulo", enabled, 0);
    assert.equal(other.sheetAvailable, false); assert.equal(other.weekly!.tasks.length, 0); assert.equal(other.weekly!.plan!.notes, "Outra conta");
    const noPlan = await readHomeData(db, owners[1], "2027-01-05", "America/Sao_Paulo", enabled, 0);
    assert.equal(noPlan.weekly!.startsOn, "2027-01-03"); assert.equal(noPlan.weekly!.plan, undefined); assert.equal(noPlan.financial!.income, "0");
    const hidden = { ...enabled, widgets: enabled.widgets.map(widget => ({ ...widget, visible: false })) };
    queries.length = 0; await readHomeData(db, owners[0], "2026-12-07", "America/Sao_Paulo", hidden, 0); assert.equal(queries.length, 0);
  } finally {
    try { for (const userId of seeded ? owners : []) { for (const table of [s.weeklyPriorities, s.weeklyPlans, s.tasks, s.financeTransactions, s.financeCategories, s.financeAccounts]) await db.delete(table).where(eq(table.userId, userId)); await db.delete(s.user).where(eq(s.user.id, userId)); } } finally { await client.end(); }
  }
});
