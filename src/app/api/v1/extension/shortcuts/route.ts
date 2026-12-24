import { getDatabase } from "@/lib/db/client";
import { DomainError } from "@/lib/domain-error";
import { authenticateExtension } from "@/features/browser-extension/repository";
import { extensionJson, extensionRequestAllowed, readSmallJson } from "@/features/browser-extension/http";
import { shortcutCommand } from "@/features/browser-shortcuts/domain";
import { changeBrowserShortcuts } from "@/features/browser-shortcuts/repository";
export async function POST(request: Request) {
  if (!extensionRequestAllowed(request)) return extensionJson({ error: "FORBIDDEN" }, 403);
  const db = getDatabase(), session = await authenticateExtension(db, request.headers.get("authorization"));
  if (!session) return extensionJson({ error: "UNAUTHORIZED" }, 401);
  if (!session.manageShortcuts) return extensionJson({ error: "RECONNECT_REQUIRED", message: "Reconecte a extensão para salvar atalhos na sua conta." }, 403);
  let input;
  try { input = shortcutCommand.parse(await readSmallJson(request, 4096)); }
  catch { return extensionJson({ error: "INVALID_INPUT", message: "Confira o nome, o endereço e a pasta." }, 400); }
  try { return extensionJson(await changeBrowserShortcuts(db, session.userId, session.id, input)); }
  catch (error) { if (error instanceof DomainError) return extensionJson({ error: "CONFLICT", message: error.message }, 409); throw error; }
}
