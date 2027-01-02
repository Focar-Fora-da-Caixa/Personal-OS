import { z } from "zod";
import { getUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { testReminder } from "@/features/reminders/job";
import { readPushConfig } from "@/features/reminders/config";
import { registerReminderDevice, revokeReminderDevice, revokeReminderEndpoint } from "@/features/reminders/repository";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
async function readBody(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" || !request.body) throw new Error("Invalid body");
  const reader = request.body.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.byteLength;
      if (size > 8192) throw new Error("Body too large");
      chunks.push(result.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
  } finally { await reader.cancel().catch(() => {}); }
}
async function authorize(request: Request) {
  const { config } = readConfig();
  if (!config || request.headers.get("origin") !== new URL(config.BETTER_AUTH_URL).origin) return null;
  const session = await getUserSession();
  return session ? { config, userId: session.user.id } : null;
}
export async function POST(request: Request) {
  const auth = await authorize(request);
  if (!auth) return reply({ error: "Sessão indisponível. Entre novamente." }, 401);
  if (!readPushConfig()) return reply({ error: "Notificações ainda indisponíveis." }, 503);
  try {
    const body = await readBody(request);
    const test = z.object({ testDevice: z.uuid(), accountId: z.string().max(36) }).strict().safeParse(body);
    if (test.success) {
      if (test.data.accountId !== auth.userId) return reply({ error: "A conta mudou. Recarregue a tela." }, 409);
      const sent = await testReminder(getDatabase(), auth.config, auth.userId, test.data.testDevice);
      return sent ? reply({ ok: true }) : reply({ error: "Dispositivo indisponível ou teste já solicitado neste minuto." }, 409);
    }
    const id = await registerReminderDevice(getDatabase(), auth.config.BETTER_AUTH_SECRET, auth.userId, body);
    return reply({ id });
  } catch (error) { return reply({ error: error instanceof DomainError ? error.message : "Não foi possível ativar o dispositivo. Confira as permissões e tente novamente." }, 400); }
}
const revoke = z.union([z.object({ id: z.uuid(), accountId: z.string().max(36) }).strict(), z.object({ endpoint: z.string().max(2048) }).strict()]);
export async function DELETE(request: Request) {
  const auth = await authorize(request);
  if (!auth) return reply({ error: "Sessão indisponível." }, 401);
  try {
    const input = revoke.parse(await readBody(request));
    if ("id" in input) {
      if (input.accountId !== auth.userId) return reply({ error: "A conta mudou. Recarregue a tela." }, 409);
      await revokeReminderDevice(getDatabase(), auth.userId, input.id);
    } else await revokeReminderEndpoint(getDatabase(), auth.userId, input.endpoint);
    return reply({ ok: true });
  } catch { return reply({ error: "Não foi possível desativar o dispositivo." }, 400); }
}
