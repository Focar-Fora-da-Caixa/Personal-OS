import { getDatabase } from "@/lib/db/client";
import { handleGuideHabits } from "@/features/agents-api/guide-habits";
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleGuideHabits(getDatabase(), request, "habits", (await params).id);
}

import { handleResource } from "@/features/agents-api/resources";
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) { return handleResource(request, "habits", (await params).id); }
