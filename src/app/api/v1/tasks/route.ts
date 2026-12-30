import { handleAgentEndpoint, unsupportedAgentMethod } from "@/features/agents-api/http";
export async function GET(request: Request) { return handleAgentEndpoint(request, "list"); }
export async function POST(request: Request) { return handleAgentEndpoint(request, "create"); }
export function DELETE() { return unsupportedAgentMethod("GET, POST"); }
export function PATCH() { return unsupportedAgentMethod("GET, POST"); }
export function PUT() { return unsupportedAgentMethod("GET, POST"); }
