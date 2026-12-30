import { handleAgentEndpoint, unsupportedAgentMethod } from "@/features/agents-api/http";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) { return handleAgentEndpoint(request, "get", (await context.params).id); }
export async function PATCH(request: Request, context: Context) { return handleAgentEndpoint(request, "patch", (await context.params).id); }
export function DELETE() { return unsupportedAgentMethod("GET, PATCH"); }
export function POST() { return unsupportedAgentMethod("GET, PATCH"); }
export function PUT() { return unsupportedAgentMethod("GET, PATCH"); }
