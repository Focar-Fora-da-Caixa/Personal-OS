import { getDatabase } from "@/lib/db/client";
import { exchangeExtensionCode } from "@/features/browser-extension/repository";
import { extensionJson, extensionRequestAllowed, readSmallJson } from "@/features/browser-extension/http";
export async function POST(request: Request) {
  if (!extensionRequestAllowed(request)) return extensionJson({ error: "FORBIDDEN" }, 403);
  try { return extensionJson(await exchangeExtensionCode(getDatabase(), await readSmallJson(request))); }
  catch { return extensionJson({ error: "CONNECTION_EXPIRED" }, 400); }
}
