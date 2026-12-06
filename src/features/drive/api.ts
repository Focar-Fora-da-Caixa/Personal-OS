import { z } from "zod";
import { driveFileId, driveResourceKey } from "./domain";
export class DriveApiError extends Error { constructor(public status: number) { super("Drive metadata unavailable"); } }
const metadata = z.object({
  id: driveFileId, name: z.string().min(1).max(240), mimeType: z.string().min(1).max(240), trashed: z.boolean().optional(),
  resourceKey: driveResourceKey.optional(), modifiedTime: z.iso.datetime({ offset: true }).optional(),
});
export async function driveMetadata(token: string, id: string, resourceKey: string | null = null, transport: typeof fetch = fetch) {
  driveFileId.parse(id); driveResourceKey.parse(resourceKey);
  const url = new URL("https://www.googleapis.com/drive/v3/files/" + id);
  url.search = new URLSearchParams({ fields: "id,name,mimeType,trashed,resourceKey,modifiedTime", supportsAllDrives: "true" }).toString();
  const response = await transport(url, { method: "GET", headers: { Authorization: "Bearer " + token, Accept: "application/json", ...(resourceKey ? { "X-Goog-Drive-Resource-Keys": id + "/" + resourceKey } : {}) }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!response.ok) { await response.body?.cancel(); throw new DriveApiError(response.status); }
  if (!response.body || Number(response.headers.get("content-length")) > 32768) { await response.body?.cancel(); throw new DriveApiError(413); }
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) { const { value, done } = await reader.read(); if (done) break; size += value.length; if (size > 32768) throw new DriveApiError(413); chunks.push(value); }
    const data = metadata.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    if (data.id !== id || data.trashed) throw new DriveApiError(404);
    return data;
  } finally { await reader.cancel().catch(() => {}); }
}
