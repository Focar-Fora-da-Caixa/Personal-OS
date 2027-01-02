import { asc, eq, gt, and, or, exists } from "drizzle-orm";
import type { Database } from "@/features/calendar/repository";
import type { AppConfig } from "@/lib/env";
import { materializeRecurrences } from "@/features/routines/repository";
import * as s from "@/lib/db/schema";
import { deliverReminders } from "@/features/reminders/job";
import { checkIntegrations } from "./check";

export async function syncBatch(db: Database, config: AppConfig, after: string | null, now = new Date()) {
  const owners = await db.select({ id: s.user.id }).from(s.user)
    .where(and(eq(s.user.emailVerified, true), after ? gt(s.user.id, after) : undefined, or(
      exists(db.select({ id: s.reminderDevices.id }).from(s.reminderDevices).where(eq(s.reminderDevices.userId, s.user.id))),
      exists(db.select({ id: s.taskRecurrenceRules.id }).from(s.taskRecurrenceRules).where(and(eq(s.taskRecurrenceRules.userId, s.user.id), eq(s.taskRecurrenceRules.active, true)))),
      exists(db.select({ id: s.googleConnections.id }).from(s.googleConnections).where(and(eq(s.googleConnections.userId, s.user.id), eq(s.googleConnections.state, "active")))),
      exists(db.select({ id: s.icloudConnections.id }).from(s.icloudConnections).where(and(eq(s.icloudConnections.userId, s.user.id), eq(s.icloudConnections.state, "active")))),
      exists(db.select({ id: s.googleSheetsConnections.id }).from(s.googleSheetsConnections).where(and(eq(s.googleSheetsConnections.userId, s.user.id), eq(s.googleSheetsConnections.state, "active")))),
    )))
    .orderBy(asc(s.user.id)).limit(2);
  const owner = owners[0];
  if (!owner) return { succeeded: 0, failed: 0, next: null };
  const results = await Promise.allSettled([
    materializeRecurrences(db, owner.id, now),
    checkIntegrations(db, config, owner.id, now),
    deliverReminders(db, config, owner.id, now),
  ]);
  const failed = results.some(result => result.status === "rejected") || (results[1].status === "fulfilled" && results[1].value.some(status => status !== "ok"));
  return { succeeded: failed ? 0 : 1, failed: failed ? 1 : 0, next: owners.length > 1 ? owner.id : null };
}
