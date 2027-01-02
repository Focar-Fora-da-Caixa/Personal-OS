import { getDatabase } from "@/lib/db/client";
import { handleGuideHabits } from "@/features/agents-api/guide-habits";
export async function POST(request: Request, { params }: { params: Promise<{ stage: string; action: string }> }) {
  const { stage, action } = await params;
  return handleGuideHabits(getDatabase(), request, "guide", stage, action);
}
