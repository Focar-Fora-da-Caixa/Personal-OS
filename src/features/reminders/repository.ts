import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Database } from "@/features/calendar/repository";
import * as s from "@/lib/db/schema";
import { digest, seal, unseal } from "@/features/calendar/crypto";
import { DomainError } from "@/lib/domain-error";
import { registerInput, subscriptionInput } from "./domain";

const context = (owner: string, id: string) => JSON.stringify(["push-subscription-v1", owner, id]);
export const listReminderDevices = (db: Pick<Database, "select">, userId: string) => db.select({
  id: s.reminderDevices.id, endpointHash: s.reminderDevices.endpointHash, label: s.reminderDevices.label,
  guide: s.reminderDevices.guide, tasks: s.reminderDevices.tasks, habits: s.reminderDevices.habits,
  createdAt: s.reminderDevices.createdAt,
}).from(s.reminderDevices).where(eq(s.reminderDevices.userId, userId));

export async function registerReminderDevice(db: Database, secret: string, userId: string, raw: unknown) {
  const input = registerInput.parse(raw);
  if (input.accountId !== userId) throw new DomainError("A conta mudou. Recarregue a tela.");
  const endpointHash = digest(input.subscription.endpoint);
  return db.transaction(async tx => {
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const [existing] = await tx.select().from(s.reminderDevices).where(eq(s.reminderDevices.endpointHash, endpointHash)).for("update");
    if (existing && existing.userId !== userId) throw new DomainError("Este navegador está vinculado a outra conta. Desative as notificações nele antes de conectar novamente.");
    if (!existing && (await listReminderDevices(tx, userId)).length >= 5) throw new DomainError("Remova um dispositivo antes de adicionar outro.");
    const id = existing?.id ?? randomUUID();
    const values = { label: input.label, ...input.categories, subscription: seal(secret, context(userId, id), JSON.stringify(input.subscription)) };
    if (existing) await tx.update(s.reminderDevices).set({ ...values, version: existing.version + 1 }).where(and(eq(s.reminderDevices.id, id), eq(s.reminderDevices.userId, userId)));
    else await tx.insert(s.reminderDevices).values({ id, userId, endpointHash, ...values });
    return id;
  });
}
export async function revokeReminderDevice(db: Database, userId: string, id: string) {
  await db.delete(s.reminderDevices).where(and(eq(s.reminderDevices.id, id), eq(s.reminderDevices.userId, userId)));
}
export async function revokeReminderEndpoint(db: Database, userId: string, endpoint: string) {
  await db.delete(s.reminderDevices).where(and(eq(s.reminderDevices.endpointHash, digest(endpoint)), eq(s.reminderDevices.userId, userId)));
}
export function readSubscription(secret: string, device: typeof s.reminderDevices.$inferSelect) {
  return subscriptionInput.parse(JSON.parse(unseal(secret, context(device.userId, device.id), device.subscription)));
}
