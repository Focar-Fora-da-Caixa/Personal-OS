import { handleAgentEndpoint, unsupportedAgentMethod } from "@/features/agents-api/http";
export async function GET(request: Request) { return handleAgentEndpoint(request, "today"); }
export function POST() { return unsupportedAgentMethod("GET"); }

export function PATCH() { return unsupportedAgentMethod("GET"); }

export function PUT() { return unsupportedAgentMethod("GET"); }

export function DELETE() { return unsupportedAgentMethod("GET"); }
