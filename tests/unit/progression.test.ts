import assert from "node:assert/strict";
import test from "node:test";
import { progression } from "../../src/features/progression/domain";
test("personal progression derives XP and rank boundaries only from accumulated active days", () => {
  assert.equal(progression(0).xp, 0); assert.equal(progression(0).level, 1); assert.equal(progression(2).next?.remaining, 1);
  assert.equal(progression(3).level, 2); assert.equal(progression(3).xp, 30); assert.equal(progression(3).progress, 0);
  assert.equal(progression(6).progress, 75); assert.equal(progression(7).level, 3); assert.equal(progression(14).level, 4);
  assert.equal(progression(180).level, 8); assert.equal(progression(180).next, null); assert.equal(progression(200).xp, 2000);
  for (const invalid of [-1, NaN, Infinity, 1.5]) assert.equal(progression(invalid).xp, 0);
});
