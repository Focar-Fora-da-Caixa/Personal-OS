import { getDatabase } from "@/lib/db/client";
import { handleGuideHabits } from "@/features/agents-api/guide-habits";
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleGuideHabits(getDatabase(), request, "habits", (await params).id);
}
