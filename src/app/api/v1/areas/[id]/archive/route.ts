import { handleResource } from "@/features/agents-api/resources";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) { return handleResource(request, "areas/archive", (await params).id); }
