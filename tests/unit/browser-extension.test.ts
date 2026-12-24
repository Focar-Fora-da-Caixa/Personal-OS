import test from "node:test";
import assert from "node:assert/strict";
import { extensionReturnPath, safeBookmarkUrl, pepuPath, extensionId } from "../../src/features/browser-extension/domain";
import { extensionRequestAllowed, readSmallJson } from "../../src/features/browser-extension/http";
import { bookmarkTrail, editableBookmark, searchBookmarks } from "../../extensions/chrome/src/bookmarks";
test("extension: continuation and destination URLs cannot become redirects or executable bookmarks", () => {
  const valid = `/extension/connect?request=550e8400-e29b-41d4-a716-446655440000&challenge=${"a".repeat(43)}`;
  assert.equal(extensionReturnPath(valid), valid);
  for (const value of ["//evil.example", "https://evil.example", "/extension/connect?request=bad", valid.replace("/connect?", "/connect/../evil?")]) assert.equal(extensionReturnPath(value), "/");
  for (const value of ["javascript:alert(1)", "data:text/html,hi", "file:///etc/passwd", "chrome://settings", "https://user:pass@example.com", "bad"]) assert.equal(safeBookmarkUrl(value), null);
  assert.equal(safeBookmarkUrl("https://example.com"), "https://example.com/");
  assert.equal(pepuPath("//evil.example"), "https://pepuos.com");
  assert.equal(pepuPath("/guide?stage=day"), "https://pepuos.com/guide?stage=day");
});
test("extension: tree navigation, accents and immutable root folders", () => {
  const tree = [{ syncing: false, id: "0", title: "", children: [{ syncing: false, id: "1", parentId: "0", title: "Barra", children: [{ syncing: false, id: "2", parentId: "1", title: "Ação", url: "https://example.com" }] }] }];
  assert.deepEqual(bookmarkTrail(tree, "2").map(node => node.id), ["0", "1", "2"]);
  assert.equal(searchBookmarks(tree, "acao")[0].id, "2");
  assert.equal(editableBookmark(tree[0].children[0]), false);
  assert.equal(editableBookmark(tree[0].children[0].children[0]), true);
});
test("extension: origin policy and bounded JSON body", async () => {
  assert.equal(extensionRequestAllowed(new Request("https://pepuos.com", { headers: { origin: "https://evil.example" } })), false);
  assert.equal(extensionRequestAllowed(new Request("https://pepuos.com", { headers: { origin: `chrome-extension://${extensionId}` } })), true);
  await assert.rejects(readSmallJson(new Request("https://pepuos.com", { method: "POST", body: "x".repeat(2049), headers: { "content-type": "application/json" } })));
});

test("extension: shortcut consent survives only the allowlisted continuation", () => {
  const path = `/extension/connect?request=550e8400-e29b-41d4-a716-446655440000&challenge=${"a".repeat(43)}&scope=shortcuts`;
  assert.equal(extensionReturnPath(path), path); assert.equal(extensionReturnPath(path.replace("shortcuts", "admin")), "/");
});
