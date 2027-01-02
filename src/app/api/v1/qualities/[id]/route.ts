import { handleResource } from "@/features/agents-api/resources";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) { return handleResource(request, "qualities", (await params).id); }
