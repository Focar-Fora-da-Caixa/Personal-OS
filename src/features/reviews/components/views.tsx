import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import type { ReviewAnswers, ReviewMetrics } from "../domain";
import { promptsForReview, type ReviewType } from "../domain";
import type { listReviewEvents } from "../repository";

export function ReviewSummary({ metrics, frozen, type = "weekly" }: { metrics: ReviewMetrics; frozen: boolean; type?: ReviewType }) {
  const label = type === "daily" ? "Resumo do dia" : type === "weekly" ? "Resumo da semana" : "Resumo do período";
  const items = [["Tarefas planejadas", metrics.plannedTasks], ["Concluídas do plano", metrics.completedTasks], ["Ainda em aberto", metrics.pendingTasks], [type === "daily" ? "Registros de hábitos" : "Dias com registro de hábito", type === "daily" ? metrics.habitEntries : metrics.habitDays]];
  return <section className="panel review-summary" aria-label={label}><PanelHeader><h2>{label}</h2><span className="outline-label">{frozen ? "Preservado na conclusão" : "Dados atuais"}</span></PanelHeader><dl className="review-metrics">{items.map(([title, count]) => <div key={title}><dt>{title}</dt><dd>{count}</dd></div>)}</dl>{metrics.plannedTasks > 0 ? <progress value={metrics.completedTasks} max={metrics.plannedTasks} aria-label="Tarefas concluídas entre as planejadas" /> : <p className="panel-copy">Nenhuma tarefa planejada para o período.</p>}{type !== "daily" && <p className="field-help">{metrics.habitEntries} registros de hábitos.</p>}<ContextHelp label={label}>O resumo considera tarefas planejadas no período e execuções de hábitos em suas próprias datas. Alterações nas tarefas atualizam os rascunhos. Ao concluir uma revisão, o resumo fica preservado. Unidades diferentes de hábitos não são somadas.</ContextHelp></section>;
}
export function ReviewAnswersView({ answers, type = "weekly" }: { answers: ReviewAnswers; type?: ReviewType }) {
  return <dl className="review-answers">{promptsForReview(type).filter(prompt => type !== "daily" || prompt.id === "wins" || prompt.id === "nextSteps" || answers[prompt.id].trim()).map(prompt => <div key={prompt.id}><dt>{prompt.title}</dt><dd>{answers[prompt.id] || "Sem anotação."}</dd></div>)}</dl>;
}
export function ReviewHistory({ events, timezone, type = "weekly" }: { type?: ReviewType; events: Awaited<ReturnType<typeof listReviewEvents>>; timezone: string }) {
  const format = new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeStyle: "short", timeZone: timezone });
  return <section className="panel"><h2>Histórico da revisão</h2>{events.length ? <ol className="review-history">{events.map(event => <li key={event.id}><div><strong>{type === "daily" ? event.kind === "completed" ? "Dia encerrado" : "Encerramento reaberto" : event.kind === "completed" ? "Revisão concluída" : "Revisão reaberta"}</strong><time dateTime={event.occurredAt.toISOString()}>{format.format(event.occurredAt)}</time></div>{event.kind === "completed" && event.answers && event.metricsSnapshot && <details><summary>Ver versão concluída</summary><p className="panel-copy">{event.metricsSnapshot.completedTasks} de {event.metricsSnapshot.plannedTasks} tarefas concluídas no plano · {event.metricsSnapshot.habitEntries} registros de hábitos.</p><ReviewAnswersView answers={event.answers} type={type} /></details>}</li>)}</ol> : <ContextHelp label="Histórico da revisão">As conclusões e reaberturas aparecerão aqui.</ContextHelp>}</section>;
}
export function WeekReviewLink({ startsOn, endsOn, today }: { startsOn: string; endsOn: string; today: string }) {
  return <section className="panel"><h2>Revisão da semana</h2>{startsOn <= today ? <ActionLink  href={`/reviews/new?date=${startsOn}`}>Revisar esta semana</ActionLink> : <p className="field-help">Disponível quando a semana começar.</p>}{endsOn > today && startsOn <= today && <ContextHelp label="Revisão da semana">Você já pode salvar reflexões. A conclusão fica disponível no último dia da semana.</ContextHelp>}</section>;
}
