import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewInput, reviewPeriod, promptsForReview, reviewPeriodLabel } from "../../src/features/reviews/domain";

test("reflexões validam tamanho, período e versão sem aceitar estado ou métricas do cliente", () => {
  const base = { id: "", startsOn: "2026-11-23", endsOn: "2026-11-29", expectedVersion: 0, wins: "  Um avanço  ", challenges: "", lessons: "", nextSteps: "", operation: "save" };
  const value = reviewInput.parse({ ...base, state: "completed", metricsSnapshot: { plannedTasks: 99 }, userId: "outro" });
  assert.equal(value.wins, "Um avanço");
  assert.equal(Object.hasOwn(value, "state"), false);
  assert.equal(Object.hasOwn(value, "metricsSnapshot"), false);
  assert.equal(Object.hasOwn(value, "userId"), false);
  assert.equal(reviewInput.safeParse({ ...base, wins: "x".repeat(20001) }).success, false);
  assert.equal(reviewInput.safeParse({ ...base, startsOn: "2026-02-30" }).success, false);
  assert.equal(reviewInput.safeParse({ ...base, expectedVersion: -1 }).success, false);
});

test("review periods: leap month, calendar quarter, year and week preferences", () => {
  const leap = reviewPeriod("monthly", "2024-02-10", 1);
  assert.equal(leap.startsOn, "2024-02-01"); assert.equal(leap.endsOn, "2024-02-29"); assert.equal(leap.next, "2024-03-01");
  const quarter = reviewPeriod("quarterly", "2026-05-31", 0);
  assert.equal(quarter.startsOn, "2026-04-01"); assert.equal(quarter.endsOn, "2026-06-30"); assert.equal(quarter.next, "2026-07-01");
  const annual = reviewPeriod("annual", "2026-12-31", 1);
  assert.equal(annual.startsOn, "2026-01-01"); assert.equal(annual.endsOn, "2026-12-31"); assert.equal(annual.next, "2027-01-01");
  assert.equal(reviewPeriod("weekly", "2026-12-05", 0).startsOn, "2026-11-29");
  assert.equal(reviewPeriod("weekly", "2026-12-05", 1).startsOn, "2026-11-30");
  assert.throws(() => reviewPeriod("monthly", "2026-02-30", 1));
});

test("review prompts and labels follow the selected period", () => {
  assert.equal(promptsForReview("weekly")[3].title, "Qual será o foco da próxima semana?");
  assert.equal(promptsForReview("monthly")[0].title, "O que funcionou neste mês?");
  assert.equal(promptsForReview("quarterly")[3].title, "Qual será o foco do próximo trimestre?");
  assert.equal(promptsForReview("annual")[3].title, "Qual será o foco do próximo ano?");
  assert.equal(reviewPeriodLabel("quarterly", "2026-04-01", "2026-06-30"), "2º trimestre de 2026");
  assert.equal(reviewPeriodLabel("annual", "2026-01-01", "2026-12-31"), "2026");
});


test("daily closure uses one civil day and keeps optional answers", () => {
  for (const weekStart of [0, 1]) {
    assert.deepEqual(reviewPeriod("daily", "2024-02-29", weekStart), { startsOn: "2024-02-29", endsOn: "2024-02-29", previous: "2024-02-28", next: "2024-03-01" });
  }
  assert.equal(reviewPeriod("daily", "2026-12-31", 1).next, "2027-01-01");
  assert.equal(reviewPeriod("daily", "2027-01-01", 1).previous, "2026-12-31");
  assert.equal(reviewPeriodLabel("daily", "2026-12-07", "2026-12-07"), "07/12/2026");
  assert.deepEqual(promptsForReview("daily").map(prompt => prompt.id), ["wins", "nextSteps", "challenges", "lessons"]);
});
