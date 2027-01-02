import { handleResource } from "@/features/agents-api/resources";
export function GET(request: Request) { return handleResource(request, "goals"); }
export function POST(request: Request) { return handleResource(request, "goals"); }
