import { agentOpenApi } from "@/features/agents-api/openapi";
export function GET() { return Response.json(agentOpenApi, { headers: { "Cache-Control": "public, max-age=300" } }); }
