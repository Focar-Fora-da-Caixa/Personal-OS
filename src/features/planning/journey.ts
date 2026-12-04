import { shiftDate, todayIn } from "@/features/daily/domain";

type Goal = { id: string; title: string; dueDate: string | null; status: string; archivedAt: Date | null };
type Task = { id: string; title: string; projectId: string | null; status: string; scheduledDate: string | null; completedAt: Date | null; archivedAt: Date | null };
type Project = { id: string; status: string; archivedAt: Date | null };
export const EXECUTION_WINDOW_DAYS = 28;
export const CONSISTENCY_THRESHOLD = 0.8;

/** Shared evidence for Home and goal detail. A project alone is not an actionable plan. */
export function goalJourney(goal: Goal, tasks: Task[], projects: Project[], taskLinks: { taskId: string; goalId: string }[], projectLinks: { projectId: string; goalId: string }[], today: string, timezone: string) {
  const projectIds = new Set(projectLinks.filter(link => link.goalId === goal.id && projects.some(project => project.id === link.projectId && !project.archivedAt && project.status !== "paused")).map(link => link.projectId));
  const directIds = new Set(taskLinks.filter(link => link.goalId === goal.id).map(link => link.taskId));
  const related = tasks.filter(task => !task.archivedAt && task.status !== "canceled" && (directIds.has(task.id) || (task.projectId && projectIds.has(task.projectId))));
  const open = related.filter(task => task.status !== "done").sort((a, b) => (a.scheduledDate ?? "9999").localeCompare(b.scheduledDate ?? "9999") || a.id.localeCompare(b.id));
  const next = open[0];
  const since = shiftDate(today, -EXECUTION_WINDOW_DAYS);
  // Today is still in progress. Future work and canceled/archived tasks are excluded.
  const due = related.filter(task => task.scheduledDate && task.scheduledDate >= since && task.scheduledDate < today);
  const onTime = due.filter(task => task.status === "done" && task.completedAt && todayIn(timezone, task.completedAt) <= task.scheduledDate!);
  const dates = due.map(task => task.scheduledDate!).sort();
  const enoughHistory = dates.length >= 2 && dates.at(-1)! >= shiftDate(dates[0], 7);
  const consistent = enoughHistory && onTime.length / due.length >= CONSISTENCY_THRESHOLD;
  const hasPlan = related.length > 0;
  const hasExecution = related.some(task => task.status === "done");
  const base = `/goals/${goal.id}`;
  let state = "strategy", label = "Estratégia", message = "Acompanhe a execução e revise o plano.", action = "Ver percurso", href = base;
  if (goal.archivedAt || goal.status === "canceled" || goal.status === "paused") {
    state = "inactive"; label = goal.archivedAt ? "Arquivada" : goal.status === "paused" ? "Pausada" : "Cancelada"; message = "Este percurso está fora do acompanhamento ativo.";
  } else if (goal.status === "completed") {
    state = "completed"; label = "Concluída"; message = "Resultado marcado como concluído por você. Reserve um momento para revisar o aprendizado.";
  } else if (!goal.dueDate) {
    state = "intention"; label = "Intenção"; message = "Sua meta ainda precisa de um prazo."; action = "Definir prazo"; href = `${base}#goal-details`;
  } else if (goal.dueDate < today) {
    state = "review"; label = "Revisar prazo"; message = "O prazo passou. Revise o resultado, a data e o plano."; action = "Revisar meta"; href = `${base}#goal-details`;
  } else if (!hasPlan) {
    state = "objective"; label = "Objetivo"; message = "Você já tem prazo. Defina uma ação concreta para começar."; action = "Planejar próxima ação"; href = `${base}#goal-plan`;
  } else if (!next) {
    state = "review"; label = "Revisar resultado"; message = "As tarefas vinculadas foram concluídas. Confira o resultado e decida o próximo passo."; action = "Revisar meta"; href = `${base}#goal-details`;
  } else if (!next.scheduledDate) {
    message = "Sua próxima ação ainda precisa de uma data."; action = "Planejar ação"; href = `/tasks/${next.id}`;
  } else if (next.scheduledDate < today) {
    state = "review"; label = "Retomar execução"; message = "Há uma ação com data passada. Conclua, reagende ou ajuste o plano."; action = "Revisar ação"; href = `/tasks/${next.id}`;
  } else if (consistent) {
    state = "consistent"; label = "Execução consistente"; message = "Seu histórico mostra continuidade. Mantenha o ritmo e acompanhe o resultado.";
  } else {
    message = enoughHistory ? "Revise o ritmo escolhido e as ações que ficaram pendentes." : "Seu plano tem uma próxima ação. Ainda não há histórico suficiente para avaliar continuidade.";
    action = "Ver próxima ação"; href = `/tasks/${next.id}`;
  }
  return { goal, state, label, message, action, href, hasPlan, hasExecution, consistent, enoughHistory, dueCount: due.length, onTimeCount: onTime.length, since, until: shiftDate(today, -1), next, related };
}
export type GoalJourney = ReturnType<typeof goalJourney>;
