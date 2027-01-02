import { handleResource } from "@/features/agents-api/resources";
export function GET(request: Request) { return handleResource(request, "plans/week"); }
export function PUT(request: Request) { return handleResource(request, "plans/week"); }
