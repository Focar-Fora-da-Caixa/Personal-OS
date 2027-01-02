import "server-only";
import { sendNotification } from "web-push";
import { and, eq, inArray, isNull, isNotNull, lt, or } from "drizzle-orm";
import type { Database } from "@/features/calendar/repository";
import type { AppConfig } from "@/lib/env";
import * as s from "@/lib/db/schema";
import { digest } from "@/features/calendar/crypto";
import { readGuide } from "@/features/guide/repository";
import { listHabitDays } from "@/features/daily/repository";
import { shiftDate, todayIn } from "@/features/daily/domain";
import { readSubscription } from "./repository";
import { readPushConfig } from "./config";
import { reminderMessages, type ReminderMessage, type PushSubscriptionData } from "./domain";

type Device = typeof s.reminderDevices.$inferSelect;
type Send = (subscription: PushSubscriptionData, message: ReminderMessage, key: string) => Promise<void>;

async function claim(db: Database, device: Device, message: ReminderMessage, now: Date) {
  return db.transaction(async tx => {
    const [current] = await tx.select().from(s.reminderDevices).where(and(eq(s.reminderDevices.id, device.id), eq(s.reminderDevices.userId, device.userId))).for("update");
    if (!current || current.version !== device.version || !current[message.category]) return false;
    const messageKey = digest(message.key);
    const [previous] = await tx.select().from(s.reminderDeliveries).where(and(eq(s.reminderDeliveries.deviceId, device.id), eq(s.reminderDeliveries.messageKey, messageKey)));
    if (previous) return false;
    await tx.insert(s.reminderDeliveries).values({ deviceId: device.id, messageKey, attemptedAt: now });
    return true;
  });
}

function pushTransport(push: NonNullable<ReturnType<typeof readPushConfig>>): Send {
  return async (subscription, message, key) => {
    await sendNotification(subscription, JSON.stringify({ title: message.title, body: message.body, href: message.href, tag: key }), {
      vapidDetails: push, TTL: 900, urgency: "normal", topic: key.slice(0, 32), timeout: 5000,
    });
  };
}

export async function testReminder(db: Database, config: AppConfig, userId: string, id: string, now = new Date()) {
  const push = readPushConfig();
  const [device] = await db.select().from(s.reminderDevices).where(and(eq(s.reminderDevices.id, id), eq(s.reminderDevices.userId, userId)));
  if (!push || !device) return false;
  const category = device.guide ? "guide" : device.tasks ? "tasks" : "habits";
  const message: ReminderMessage = { key: `test:${Math.floor(now.getTime() / 60000)}`, category, title: "Lembretes do Pepu", body: "Seu dispositivo está conectado.", href: "/guide" };
  if (!await claim(db, device, message, now)) return false;
  await pushTransport(push)(readSubscription(config.BETTER_AUTH_SECRET, device), message, digest(message.key));
  return true;
}

export async function deliverReminders(db: Database, config: AppConfig, userId: string, now = new Date(), transport?: Send) {
  const push = readPushConfig();
  if (!push && !transport) return;
  const devices = await db.select().from(s.reminderDevices).where(eq(s.reminderDevices.userId, userId));
  if (!devices.length) return;
  const [prefs] = await db.select({ timezone: s.preferences.timezone, weekStartsOn: s.preferences.weekStartsOn }).from(s.preferences).where(eq(s.preferences.userId, userId));
  if (!prefs) return;
  const today = todayIn(prefs.timezone, now);
  const [guide, timed, habits] = await Promise.all([
    readGuide(db, userId, prefs.timezone, prefs.weekStartsOn, now),
    devices.some(device => device.tasks) ? db.select({ id: s.tasks.id, scheduledDate: s.tasks.scheduledDate, scheduledTime: s.tasks.scheduledTime }).from(s.tasks).where(and(eq(s.tasks.userId, userId), isNull(s.tasks.archivedAt), inArray(s.tasks.status, ["todo", "in_progress"]), isNotNull(s.tasks.scheduledTime), or(eq(s.tasks.scheduledDate, today), eq(s.tasks.scheduledDate, shiftDate(today, -1))))) : [],
    devices.some(device => device.habits) ? listHabitDays(db, userId, today) : [],
  ]);
  const messages = reminderMessages(guide, now, timed, habits.some(habit => !habit.period.completed));
  const send = transport ?? pushTransport(push!);
  await Promise.all(devices.map(async device => {
    await db.delete(s.reminderDeliveries).where(and(eq(s.reminderDeliveries.deviceId, device.id), lt(s.reminderDeliveries.attemptedAt, new Date(now.getTime() - 8 * 86400000))));
    const selected = messages.filter(message => device[message.category]);
    // If a closing reminder is present, suppress the redundant habit prompt.
    const closing = selected.some(message => message.key.startsWith("guide:close:"));
    for (const message of selected.filter(message => !closing || message.category !== "habits")) {
      if (!await claim(db, device, message, now)) continue;
      try { await send(readSubscription(config.BETTER_AUTH_SECRET, device), message, digest(message.key)); }
      catch (error) {
        const status = (error as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 410) await db.delete(s.reminderDevices).where(and(eq(s.reminderDevices.id, device.id), eq(s.reminderDevices.userId, userId), eq(s.reminderDevices.version, device.version)));
        // Delivery is at-most-once, including ambiguous network errors. Never log subscription secrets.
        else console.warn("Reminder delivery failed", { status: typeof status === "number" ? status : "transport" });
      }
    }
  }));
}
