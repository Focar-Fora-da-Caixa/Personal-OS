import { z } from "zod";
import { civilDate } from "@/features/daily/domain";

export const REVIEW_TEMPLATE_VERSION = 1;
export const reviewPrompts = [
  { id: "wins", title: "O que funcionou nesta semana?", hint: "Reconheça avanços, decisões e pequenas vitórias." },
  { id: "challenges", title: "O que dificultou o caminho?", hint: "Observe obstáculos e limites sem transformar isso em julgamento." },
  { id: "lessons", title: "O que você aprendeu?", hint: "Que aprendizado vale levar para a próxima semana?" },
  { id: "nextSteps", title: "Qual será o foco da próxima semana?", hint: "Escolha ajustes e próximos passos concretos." },
] as const;
const answer = z.string().trim().max(20000);
export const reviewAnswers = z.object({ wins: answer, challenges: answer, lessons: answer, nextSteps: answer });
export type ReviewAnswers = z.infer<typeof reviewAnswers>;
export const emptyReviewAnswers: ReviewAnswers = { wins: "", challenges: "", lessons: "", nextSteps: "" };
export type ReviewMetrics = { ruleVersion: 1; plannedTasks: number; completedTasks: number; pendingTasks: number; habitEntries: number; habitDays: number; computedAt: string; asOfDate: string };
export const reviewInput = reviewAnswers.extend({ id: z.union([z.uuid(), z.literal("")]), startsOn: civilDate, endsOn: civilDate, expectedVersion: z.coerce.number().int().nonnegative(), operation: z.enum(["save", "complete"]).default("save") });
export const reopenReviewInput = z.object({ id: z.uuid(), expectedVersion: z.coerce.number().int().positive() });
