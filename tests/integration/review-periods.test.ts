import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import * as s from "../../src/lib/db/schema";
import { reviewInput, reviewPeriod, type ReviewType } from "../../src/features/reviews/domain";
import { listReviews, readReview, readReviewPeriod, saveReview, reopenReview, listReviewEvents } from "../../src/features/reviews/repository";

test("review periods: isolated concurrent creation, canonical dates, completion, frozen history and filtering", async () => {
  const url = new URL(process.env.DATABASE_URL || "http://invalid");
  assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname.endsWith("_test"));
  const client = await mysql.createConnection({ uri: url.toString(), timezone: "Z" }), db = drizzle({ client, schema: s, mode: "default" });
  const a = randomUUID(), b = randomUUID(), task = randomUUID(), today = "2026-12-05";
  const form = (type: ReviewType, date: string) => reviewInput.parse({ type, ...reviewPeriod(type, date, 1), id: "", expectedVersion: 0, operation: "save", wins: "Original preservado", challenges: "", lessons: "", nextSteps: "" });
  try {
    await migrate(db, { migrationsFolder: "db/migrations" });
    await db.insert(s.user).values([a, b].map(id => ({ id, name: "Review Period", email: `${id}@example.com`, emailVerified: true })));
    await db.insert(s.tasks).values([a, b].map((userId, i) => ({ id: i ? randomUUID() : task, userId, title: "Task", scheduledDate: "2026-11-15", status: "done" as const, completedAt: new Date() })));
    for (const [type, date] of [["monthly", "2026-11-10"], ["quarterly", "2026-08-01"], ["annual", "2025-05-01"]] as const) {
      const input = form(type, date);
      const attempts = await Promise.allSettled([1, 2].map(() => saveReview(db, a, today, "America/Sao_Paulo", 1, input)));
      const success = attempts.find((r): r is PromiseFulfilledResult<string> => r.status === "fulfilled")!;
      assert.equal(attempts.filter(r => r.status === "fulfilled").length, 1);
      const id = success.value;
      assert.equal((await readReviewPeriod(db, a, date, type, 1)).review?.id, id);
      assert.equal(await readReview(db, b, id), undefined);
      await assert.rejects(saveReview(db, b, today, "UTC", 1, { ...input, id, expectedVersion: 1 }));
      await assert.rejects(saveReview(db, a, today, "UTC", 1, { ...input, id, expectedVersion: 1, type: "weekly" }));
      await saveReview(db, a, today, "UTC", 1, { ...input, id, expectedVersion: 1, operation: "complete" });
      const completed = (await readReview(db, a, id))!;
      assert.equal(completed.type, type); assert.equal(completed.state, "completed"); assert.equal(completed.metricsSnapshot?.plannedTasks, type === "monthly" ? 1 : 0);
      await assert.rejects(saveReview(db, a, today, "UTC", 1, { ...input, id, expectedVersion: 2 }), /Reabra/);
      if (type === "monthly") {
        await db.update(s.tasks).set({ status: "canceled", completedAt: null, version: 2 }).where(eq(s.tasks.id, task));
        assert.equal((await readReview(db, a, id))!.metricsSnapshot!.plannedTasks, 1);
      }
      await reopenReview(db, a, { id, expectedVersion: 2 });
      await saveReview(db, a, today, "UTC", 1, { ...input, id, expectedVersion: 3, operation: "complete", wins: "Reflexão atualizada" });
      assert.equal((await listReviewEvents(db, a, id)).length, 3);
      assert.equal((await listReviews(db, a, "Original preservado", "completed", type)).length, 1, "history remains searchable");
    }
    const current = form("monthly", today);
    await assert.rejects(saveReview(db, a, today, "UTC", 1, { ...current, operation: "complete" }), /último dia/);
    const draft = await saveReview(db, a, today, "UTC", 1, current);
    assert.equal((await readReview(db, a, draft))!.state, "draft");
    await saveReview(db, a, today, "UTC", 1, form("quarterly", today));
    await saveReview(db, a, today, "UTC", 1, form("annual", today));
    assert.equal((await listReviews(db, a, "", "all", "monthly")).length, 2);
    assert.equal((await listReviews(db, b, "", "all")).length, 0);
    await assert.rejects(saveReview(db, a, today, "UTC", 1, form("annual", "2027-01-01")), /período começar/);
    await assert.rejects(saveReview(db, a, today, "UTC", 1, { ...form("monthly", "2024-02-01"), startsOn: "2024-02-02" }));
  } finally {
    for (const owner of [a, b]) {
      for (const table of [s.reviewEvents, s.reviews, s.tasks]) await db.delete(table).where(eq(table.userId, owner));
      await db.delete(s.user).where(eq(s.user.id, owner));
    }
    await client.end();
  }
});
