import { getOwnerSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const current = await getOwnerSession();
  if (!current) return Response.json({ error: { code: "UNAUTHORIZED", message: "Entre para continuar." } }, { status: 401, headers: { "Cache-Control": "no-store" } });
  return Response.json({ data: { id: current.user.id, name: current.user.name }, meta: { requestId: crypto.randomUUID() } }, { headers: { "Cache-Control": "no-store" } });
}
