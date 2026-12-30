import { handleAgentEndpoint, unsupportedAgentMethod } from "@/features/agents-api/http";
export async function POST(request: Request) { return handleAgentEndpoint(request, "inbox"); }
export function GET() { return unsupportedAgentMethod("POST"); }
export function DELETE() { return unsupportedAgentMethod("POST"); }

export function PATCH() { return unsupportedAgentMethod("POST"); }

export function PUT() { return unsupportedAgentMethod("POST"); }
