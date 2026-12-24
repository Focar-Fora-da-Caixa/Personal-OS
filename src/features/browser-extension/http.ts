import { extensionOrigin } from "./domain";
export const extensionHeaders = { "Cache-Control": "private, no-store", "Vary": "Origin, Authorization" };
export function extensionRequestAllowed(request: Request) {
  // Chrome extension fetches have host permission; no cookie or generic web CORS access.
  const origin = request.headers.get("origin");
  return origin === null || origin === extensionOrigin;
}
export function extensionJson(body: unknown, status = 200) { return Response.json(body, { status, headers: extensionHeaders }); }
export async function readSmallJson(request: Request, maxBytes = 2048) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new Error("JSON required");
  const reader = request.body?.getReader(); if (!reader) throw new Error("Empty body");
  const chunks: Uint8Array[] = []; let length = 0;
  try { for (;;) { const result = await reader.read(); if (result.done) break; length += result.value.length; if (length > maxBytes) throw new Error("Body too large"); chunks.push(result.value); } }
  finally { await reader.cancel(); }
  const bytes = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}
