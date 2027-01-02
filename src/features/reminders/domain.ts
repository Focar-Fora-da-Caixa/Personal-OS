import { z } from "zod";
import { DateTime } from "luxon";
import type { GuideSummary } from "@/features/guide/domain";

export const categories = z.object({ guide: z.boolean(), tasks: z.boolean(), habits: z.boolean() }).strict();
export type ReminderCategories = z.infer<typeof categories>;
export const defaults: ReminderCategories = { guide: true, tasks: false, habits: false };

export function allowedPushEndpoint(value: string) {
  try {
    const url = new URL(value), host = url.hostname;
    const allowed = host === "fcm.googleapis.com" || host === "updates.push.services.mozilla.com" || host === "push.services.mozilla.com" || host.endsWith(".push.apple.com") || host.endsWith(".notify.windows.com");
    return allowed && url.protocol === "https:" && !url.port && !url.username && !url.password && !url.hash && url.pathname.length > 1;
  } catch { return false; }
}
const base64url = /^[A-Za-z0-9_-]+$/;
export const subscriptionInput = z.object({
  endpoint: z.string().max(2048).refine(allowedPushEndpoint),
  keys: z.object({ p256dh: z.string().regex(base64url).length(87), auth: z.string().regex(base64url).length(22) }).strict(),
}).strict();
export const registerInput = z.object({ accountId: z.string().max(36), label: z.string().trim().min(1).max(80), categories, subscription: subscriptionInput }).strict();
export type PushSubscriptionData = z.infer<typeof subscriptionInput>;
export type ReminderMessage = { key: string; category: keyof ReminderCategories; title: string; body: string; href: string };
const windowMs = 30 * 60_000;
export function dueWithinWindow(due: string | null, now: Date) {
  if (!due) return false;
  const elapsed = now.getTime() - Date.parse(due);
  return elapsed >= 0 && elapsed < windowMs;
}
export function reminderMessages(guide: GuideSummary, now: Date, timed: { id: string; scheduledDate: string | null; scheduledTime: string | null }[], pendingHabits: boolean): ReminderMessage[] {
  const messages: ReminderMessage[] = [];
  if (guide.enabled) {
    for (const stage of guide.stages) {
      if (stage.key === "execution" || !stage.actionable || stage.deferred || !dueWithinWindow(stage.remindAt, now)) continue;
      const title = { week: "Hora de preparar a semana", day: "Hora de organizar o dia", close: "Hora de encerrar o dia" }[stage.key];
      messages.push({ key: `guide:${stage.key}:${stage.startsOn}:${stage.remindAt}`, category: "guide", title, body: "Abra o Pepu para dar o próximo passo.", href: stage.href });
    }
  }
  // Group tasks with the same 15-minute local slot, without exposing private titles.
  const slots = new Set<string>();
  for (const task of timed) {
    if (!task.scheduledDate || !task.scheduledTime) continue;
    const at = DateTime.fromISO(`${task.scheduledDate}T${task.scheduledTime}`, { zone: guide.timezone });
    if (!at.isValid || !dueWithinWindow(at.toISO(), now)) continue;
    const slot = at.set({ minute: Math.floor(at.minute / 15) * 15 }).toISO()!;
    if (slots.has(slot)) continue;
    slots.add(slot);
    messages.push({ key: `task:${slot}`, category: "tasks", title: "Você tem uma tarefa planejada", body: "Confira seu dia no Pepu.", href: `/daily?date=${task.scheduledDate}` });
  }
  const close = guide.stages.find(stage => stage.key === "close");
  if (pendingHabits && close?.actionable && !close.deferred && dueWithinWindow(close.remindAt, now)) {
    messages.push({ key: `habits:${guide.today}`, category: "habits", title: "Confira seus hábitos de hoje", body: "Registre apenas o que você realizou.", href: `/daily?date=${guide.today}` });
  }
  return messages;
}
