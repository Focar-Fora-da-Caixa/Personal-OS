import { getDatabase } from "@/lib/db/client";
import { handleGuideHabits } from "@/features/agents-api/guide-habits";
export function GET(request: Request) { return handleGuideHabits(getDatabase(), request, "habits"); }

import { handleResource } from "@/features/agents-api/resources";
export function POST(request: Request) { return handleResource(request, "habits"); }
