import { getDatabase } from "@/lib/db/client";
import { authenticateExtension, revokeExtensionSession } from "@/features/browser-extension/repository";
import { extensionJson, extensionRequestAllowed } from "@/features/browser-extension/http";
export async function POST(request: Request) {
  if (!extensionRequestAllowed(request)) return extensionJson({ error: "FORBIDDEN" }, 403);
  const db = getDatabase(), session = await authenticateExtension(db, request.headers.get("authorization"));
  if (session) await revokeExtensionSession(db, session.userId, session.id);
  return extensionJson({ ok: true });
}
