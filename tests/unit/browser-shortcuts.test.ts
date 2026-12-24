import test from "node:test";
import assert from "node:assert/strict";
import { shortcutCommand } from "../../src/features/browser-shortcuts/domain";
const link = { operation: "save-link", id: "550e8400-e29b-41d4-a716-446655440000", expectedVersion: 0, title: "Test", url: "https://example.com/", folderId: null };
test("Pepu shortcuts: commands reject unsafe URLs, identity injection, unbounded data and stale shapes", () => {
  assert.equal(shortcutCommand.parse(link).operation, "save-link");
  for (const url of ["javascript:alert(1)", "data:text/html,test", "chrome://settings", "https://user:secret@example.com/", `https://example.com/${"á".repeat(400)}`]) assert.equal(shortcutCommand.safeParse({ ...link, url }).success, false);
  for (const patch of [{ expectedVersion: -1 }, { title: "" }, { title: "a".repeat(121) }, { folderId: "not-uuid" }, { userId: link.id }]) assert.equal(shortcutCommand.safeParse({ ...link, ...patch }).success, false);
});
