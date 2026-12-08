import { z } from "zod";
import { civilDate } from "@/features/daily/domain";
import { DateTime } from "luxon";
import { startOfWeek } from "@/features/planning/domain";

export const reviewTypes = ["daily", "weekly", "monthly", "quarterly", "annual"] as const;
export const reviewTypeSchema = z.enum(reviewTypes);
export type ReviewType = z.infer<typeof reviewTypeSchema>;
export const reviewTypeInfo: Record<ReviewType, { label: string; title: string; current: string; next: string }> = {
  daily: { label: "Diária", title: "Encerramento do dia", current: "neste dia", next: "próximo dia" },
  weekly: { label: "Semanal", title: "Revisão semanal", current: "nesta semana", next: "próxima semana" },
  monthly: { label: "Mensal", title: "Revisão mensal", current: "neste mês", next: "próximo mês" },
  quarterly: { label: "Trimestral", title: "Revisão trimestral", current: "neste trimestre", next: "próximo trimestre" },
  annual: { label: "Anual", title: "Revisão anual", current: "neste ano", next: "próximo ano" },
};
export function reviewPeriod(type: ReviewType, date: string, weekStartsOn: number) {
  civilDate.parse(date);
  const day = DateTime.fromISO(date, { zone: "UTC" });
  const start = type === "daily" ? day.startOf("day") : type === "weekly" ? DateTime.fromISO(startOfWeek(date, weekStartsOn), { zone: "UTC" }) : day.startOf(type === "monthly" ? "month" : type === "quarterly" ? "quarter" : "year");
  const duration = type === "daily" ? { days: 1 } : type === "weekly" ? { days: 7 } : { months: type === "monthly" ? 1 : type === "quarterly" ? 3 : 12 };
  const next = start.plus(duration);
  return { startsOn: start.toISODate()!, endsOn: next.minus({ days: 1 }).toISODate()!, previous: start.minus(duration).toISODate()!, next: next.toISODate()! };
}
export function reviewPeriodLabel(type: ReviewType, startsOn: string, endsOn: string) {
  const date = DateTime.fromISO(startsOn, { zone: "UTC", locale: "pt-BR" });
  if (type === "daily") return date.toFormat("dd/MM/yyyy");
  if (type === "monthly") return date.toFormat("LLLL 'de' yyyy");
  if (type === "quarterly") return `${Math.ceil(date.month / 3)}º trimestre de ${date.year}`;
  if (type === "annual") return String(date.year);
  return `Semana de ${startsOn.split("-").reverse().join("/")} a ${endsOn.split("-").reverse().join("/")}`;
}

export const REVIEW_TEMPLATE_VERSION = 1;
export const reviewPrompts = [
  { id: "wins", title: "O que funcionou nesta semana?", hint: "Reconheça avanços, decisões e pequenas vitórias." },
  { id: "challenges", title: "O que dificultou o caminho?", hint: "Observe obstáculos e limites sem transformar isso em julgamento." },
  { id: "lessons", title: "O que você aprendeu?", hint: "Que aprendizado vale levar para a próxima semana?" },
  { id: "nextSteps", title: "Qual será o foco da próxima semana?", hint: "Escolha ajustes e próximos passos concretos." },
] as const;
export function promptsForReview(type: ReviewType = "weekly") {
  const info = reviewTypeInfo[type];
  if (type === "daily") {
    const titles = { wins: "O que vale registrar deste dia?", challenges: "O que dificultou o dia?", lessons: "O que você aprendeu?", nextSteps: "Qual é o foco do próximo dia?" };
    return [reviewPrompts[0], reviewPrompts[3], reviewPrompts[1], reviewPrompts[2]].map(prompt => ({ ...prompt, title: titles[prompt.id], hint: prompt.id === "nextSteps" ? "Escolha um próximo passo. As tarefas só mudam de data quando você as reagenda." : prompt.id === "lessons" ? "Que aprendizado vale levar para os próximos dias?" : prompt.hint }));
  }
  return reviewPrompts.map(prompt => ({ ...prompt,
    title: prompt.id === "wins" ? `O que funcionou ${info.current}?` : prompt.id === "nextSteps" ? `Qual será o foco ${type === "weekly" ? "da" : "do"} ${info.next}?` : prompt.title,
    hint: prompt.id === "lessons" ? `Que aprendizado vale levar para ${type === "weekly" ? "a" : "o"} ${info.next}?` : prompt.hint,
  }));
}
const answer = z.string().trim().max(20000);
export const reviewAnswers = z.object({ wins: answer, challenges: answer, lessons: answer, nextSteps: answer });
export type ReviewAnswers = z.infer<typeof reviewAnswers>;
export const emptyReviewAnswers: ReviewAnswers = { wins: "", challenges: "", lessons: "", nextSteps: "" };
export type ReviewMetrics = { ruleVersion: 1; plannedTasks: number; completedTasks: number; pendingTasks: number; habitEntries: number; habitDays: number; computedAt: string; asOfDate: string };
export const reviewInput = reviewAnswers.extend({ type: reviewTypeSchema.optional(), id: z.union([z.uuid(), z.literal("")]), startsOn: civilDate, endsOn: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), operation: z.enum(["save", "complete"]).default("save") });
export const reopenReviewInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive() });
