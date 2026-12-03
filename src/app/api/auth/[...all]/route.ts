import { getAuth } from "@/lib/auth/server";
import { readConfig } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handler(request: Request) {
  if (!readConfig().config) return Response.json({ error: { code: "AUTH_NOT_CONFIGURED", message: "O acesso ainda não está configurado." } }, { status: 503 });
  return getAuth().handler(request);
}
export const GET = handler;
export const POST = handler;
