import assert from "node:assert/strict";
import test from "node:test";
import { defaultFavorites, favoritesInput, greeting, mobileFavorites, nicknameInput } from "../../src/features/experience/domain";

test("experience validates nickname and an ordered allowlist of unique mobile shortcuts", () => {
  assert.equal(nicknameInput.parse({ nickname: "  Léo  ", expectedVersion: 1 }).nickname, "Léo");
  for (const nickname of [" ", "x".repeat(41), "Leo\nX"]) assert.equal(nicknameInput.safeParse({ nickname, expectedVersion: 1 }).success, false);
  for (const favorites of [[], ["/", "/"], ["https://evil.example"], ["/", "/daily", "/finance", "/calendar", "/goals"]]) assert.equal(favoritesInput.safeParse({ favorites, expectedVersion: 1 }).success, false);
  assert.deepEqual(mobileFavorites(["/finance", "/goals"]), ["/finance", "/goals"]);
  for (const value of [null, {}, ["/missing"], []]) assert.deepEqual(mobileFavorites(value), defaultFavorites);
});

test("greetings follow the user's timezone, including night and day boundaries", () => {
  const text = (iso: string) => greeting("Léo", "America/Sao_Paulo", new Date(iso));
  assert.equal(text("2026-12-05T07:59:00Z"), "Boa noite, Léo.");
  assert.equal(text("2026-12-05T08:00:00Z"), "Bom dia, Léo.");
  assert.equal(text("2026-12-05T15:00:00Z"), "Boa tarde, Léo.");
  assert.equal(text("2026-12-05T21:00:00Z"), "Boa noite, Léo.");
  assert.equal(greeting(null, "UTC", new Date("2026-12-05T08:00:00Z")), "Bom dia.");
  assert.equal(greeting("A", "Asia/Tokyo", new Date("2026-12-05T08:00:00Z")), "Boa tarde, A.");
});
