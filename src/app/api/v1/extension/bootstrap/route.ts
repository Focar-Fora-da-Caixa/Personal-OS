import { getDatabase } from "@/lib/db/client";
import { authenticateExtension, readExtensionBootstrap } from "@/features/browser-extension/repository";
import { extensionJson, extensionRequestAllowed } from "@/features/browser-extension/http";
export async function GET(request: Request) {
  if (!extensionRequestAllowed(request)) return extensionJson({ error: "FORBIDDEN" }, 403);
  const db = getDatabase(), session = await authenticateExtension(db, request.headers.get("authorization"));
  if (!session) return extensionJson({ error: "UNAUTHORIZED" }, 401);
  return extensionJson(await readExtensionBootstrap(db, session.userId, session.manageShortcuts));
}
