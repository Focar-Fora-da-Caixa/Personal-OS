import { handleResource } from "@/features/agents-api/resources";
export function POST(request: Request) { return handleResource(request, "day-script/apply"); }
