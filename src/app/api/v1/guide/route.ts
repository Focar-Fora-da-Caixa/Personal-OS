import { handleGuideHabits } from "@/features/agents-api/guide-habits";
import { eq } from "drizzle-orm";
import { getUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { readGuide } from "@/features/guide/repository";
export async function GET(request: Request) {
  if (request.headers.has("authorization")) return handleGuideHabits(getDatabase(), request, "guide");
  const headers = { "Cache-Control": "private, no-store", "Vary": "Cookie" };
  const session = await getUserSession();
  if (!session) return Response.json({ error: { code: "UNAUTHORIZED" } }, { status: 401, headers });
  const db = getDatabase(), [settings] = await db.select().from(preferences).where(eq(preferences.userId, session.user.id));
  return Response.json(await readGuide(db, session.user.id, settings?.timezone ?? "America/Sao_Paulo", settings?.weekStartsOn ?? 1), { headers });
}
