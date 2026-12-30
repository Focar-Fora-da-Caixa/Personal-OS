import { handleAgentEndpoint, agentFailure, unsupportedAgentMethod } from "@/features/agents-api/http";
import { AgentError } from "@/features/agents-api/domain";
import { getUserSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (request.headers.has("authorization")) return handleAgentEndpoint(request, "me");
  const current = await getUserSession();
  if (!current) return agentFailure(new AgentError(401, "unauthorized", "Entre ou use seu token pessoal para continuar."));
  return Response.json({ data: { id: current.user.id, name: current.user.name }, meta: { requestId: crypto.randomUUID() } }, { headers: { "Cache-Control": "no-store" } });
}

export function POST() { return unsupportedAgentMethod("GET"); }

export function PATCH() { return unsupportedAgentMethod("GET"); }

export function PUT() { return unsupportedAgentMethod("GET"); }

export function DELETE() { return unsupportedAgentMethod("GET"); }
