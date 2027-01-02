import { handleResource } from "@/features/agents-api/resources";
export function GET(request: Request) { return handleResource(request, "recurrences"); }
export function POST(request: Request) { return handleResource(request, "recurrences"); }
