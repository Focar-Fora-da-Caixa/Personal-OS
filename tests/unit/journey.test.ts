import assert from "node:assert/strict";
import { test } from "node:test";
import { goalJourney } from "../../src/features/planning/journey";

type Goal = Parameters<typeof goalJourney>[0];
type Task = Parameters<typeof goalJourney>[1][number];
const goal: Goal = { id: "g", title: "Aprender", dueDate: "2027-02-01", status: "active", archivedAt: null };
const task: Task = { id: "t", title: "Praticar", projectId: null, status: "todo", scheduledDate: "2026-12-04", completedAt: null, archivedAt: null };
const links = [{ goalId: "g", taskId: "t" }];
const run = (g: Goal = goal, tasks: Task[] = [task], direct = links, projects: { id: string; status: string; archivedAt: Date | null }[] = [], projectLinks: { projectId: string; goalId: string }[] = []) => goalJourney(g, tasks, projects, direct, projectLinks, "2026-12-03", "America/Sao_Paulo");

test("percurso distingue intenção, objetivo, estratégia e prazo vencido sem inferir sucesso", () => {
  assert.equal(run({ ...goal, dueDate: null }).state, "intention");
  assert.equal(run(goal, []).state, "objective");
  assert.equal(run().state, "strategy");
  assert.equal(run({ ...goal, dueDate: "2026-12-02" }).state, "review");
  assert.equal(run({ ...goal, status: "completed" }).state, "completed");
  assert.equal(run({ ...goal, status: "paused" }).state, "inactive");
});
test("vínculos diretos e projetos são deduplicados; projetos inativos e tarefas canceladas ficam fora", () => {
  const project = { id: "p", status: "in_progress", archivedAt: null };
  const linked = { ...task, projectId: "p" };
  assert.equal(run(goal, [linked], links, [project], [{ goalId: "g", projectId: "p" }]).related.length, 1);
  assert.equal(run(goal, [linked], [], [project], [{ goalId: "g", projectId: "p" }]).hasPlan, true);
  assert.equal(run(goal, [linked], [], [{ ...project, status: "paused" }], [{ goalId: "g", projectId: "p" }]).hasPlan, false);
  assert.equal(run(goal, [{ ...task, status: "canceled" }]).hasPlan, false);
});
test("continuidade respeita frequência semanal, janela fechada e fuso da conclusão", () => {
  const past = ["2026-11-18", "2026-11-25"].map((date, i) => ({ ...task, id: `past${i}`, scheduledDate: date, status: "done", completedAt: new Date(`${date}T22:00:00Z`) }));
  const direct = [...links, ...past.map(t => ({ goalId: "g", taskId: t.id }))];
  const j = run(goal, [...past, task], direct);
  assert.equal(j.state, "consistent"); assert.equal(j.dueCount, 2);
  const late = { ...past[1], completedAt: new Date("2026-11-26T04:00:00Z") };
  assert.equal(run(goal, [past[0], late, task], direct).consistent, false);
  const localSameDay = { ...past[1], completedAt: new Date("2026-11-26T01:00:00Z") };
  assert.equal(run(goal, [past[0], localSameDay, task], direct).consistent, true);
  assert.equal(run(goal, [past[0], task], direct).enoughHistory, false);
  assert.equal(run(goal, [{ ...task, scheduledDate: "2026-12-03" }]).dueCount, 0);
});
test("ações sem data, atrasadas ou esgotadas levam à revisão concreta", () => {
  assert.match(run(goal, [{ ...task, scheduledDate: null }]).href, /tasks\/t/);
  assert.equal(run(goal, [{ ...task, scheduledDate: "2026-12-02" }]).label, "Retomar execução");
  assert.equal(run(goal, [{ ...task, status: "done" }]).label, "Revisar resultado");
});
