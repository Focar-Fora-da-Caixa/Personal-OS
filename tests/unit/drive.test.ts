import assert from "node:assert/strict";
import test from "node:test";
import { driveHref, driveFilters } from "../../src/features/drive/domain";
import { driveMetadata, DriveApiError } from "../../src/features/drive/api";

test("Drive metadata: fixed host, metadata only, bounded responses, no redirects and resource keys", async () => {
  const transport: typeof fetch = async (input, options) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://www.googleapis.com"); assert.equal(url.pathname, "/drive/v3/files/file_123");
    assert.equal(url.searchParams.get("alt"), null); assert.equal(url.searchParams.get("fields"), "id,name,mimeType,trashed,resourceKey,modifiedTime");
    assert.equal(options!.method, "GET"); assert.equal(options!.redirect, "error"); assert.equal(options!.cache, "no-store");
    assert.equal(new Headers(options!.headers).get("X-Goog-Drive-Resource-Keys"), "file_123/key_123");
    return Response.json({ id: "file_123", name: "Original", mimeType: "application/pdf", resourceKey: "key_123", webViewLink: "javascript:alert(1)", content: "not requested" });
  };
  const result = await driveMetadata("test-token", "file_123", "key_123", transport);
  assert.equal(result.name, "Original"); assert.equal("webViewLink" in result, false); assert.equal("content" in result, false);
  for (const id of ["../x", "a?b", "https://evil.example", "x\r\nHeader: y"]) await assert.rejects(driveMetadata("test-token", id, null, transport));
  for (const response of [Response.json({ id: "different", name: "X", mimeType: "x" }), Response.json({ id: "file_123", name: "X", mimeType: "x", trashed: true }), new Response("x".repeat(32769))]) await assert.rejects(driveMetadata("t", "file_123", null, async () => response));
  await assert.rejects(driveMetadata("t", "file_123", null, async () => new Response("", { status: 403 })), error => error instanceof DriveApiError && error.status === 403);
  assert.equal(driveHref("file_123", "application/pdf", "key_123"), "https://drive.google.com/file/d/file_123/view?resourcekey=key_123");
  assert.equal(driveHref("folder_123", "application/vnd.google-apps.folder"), "https://drive.google.com/drive/folders/folder_123");
  assert.equal(driveFilters.safeParse({ view: "entire-drive" }).success, false);
});
