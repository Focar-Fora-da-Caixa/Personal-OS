import { handleResource } from "@/features/agents-api/resources";
export function GET(request: Request) { return handleResource(request, "day-script"); }
export function PUT(request: Request) { return handleResource(request, "day-script"); }
