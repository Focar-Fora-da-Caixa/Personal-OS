import { validSyncAuthorization } from "@/features/sync/auth";
import { syncBatch } from "@/features/sync/recurrences";
import { readConfig } from "@/lib/env";
import { getDatabase } from "@/lib/db/client";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!validSyncAuthorization(request.headers.get("authorization"), process.env.PEPU_SYNC_SECRET)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  }
  const after = new URL(request.url).searchParams.get("after");
  if (after !== null && (after.length > 36 || !/^[a-zA-Z0-9_-]+$/.test(after))) {
    return Response.json({ error: "invalid_cursor" }, { status: 400, headers });
  }
  try {
    const { config } = readConfig();
    if (!config) return Response.json({ error: "sync_unavailable" }, { status: 503, headers });
    return Response.json(await syncBatch(getDatabase(), config, after), { headers });
  } catch {
    return Response.json({ error: "sync_failed" }, { status: 503, headers });
  }
}
