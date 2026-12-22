"use client";
import { ActionGroup } from "@/components/ui/action-group";

import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useId, useState } from "react";
import type { reviews } from "@/lib/db/schema";
import { initialState } from "@/features/daily/domain";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { emptyReviewAnswers, promptsForReview, reviewTypeSchema, type ReviewType } from "../domain";
import { saveReviewAction, reopenReviewAction } from "../actions";

export function ReviewForm({ review, date, endsOn, today, type = "weekly" }: { review?: typeof reviews.$inferSelect; date: string; endsOn: string; today: string; type?: ReviewType }) {
  const [state, action, pending] = useActionState(saveReviewAction, initialState);
  const [answers, setAnswers] = useState({ ...(review?.answers ?? emptyReviewAnswers) });
  const id = useId();
  const selectedType = reviewTypeSchema.parse(review?.type ?? type);
  useUnsavedChanges(!pending && JSON.stringify(answers) !== JSON.stringify(review?.answers ?? emptyReviewAnswers));
  const prompts = promptsForReview(selectedType);
  const question = (prompt: typeof prompts[number], index: number) => <section className="review-question" key={prompt.id}><span className="value-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><div className="heading-with-help"><label htmlFor={`${id}-${prompt.id}`}>{prompt.title}</label><ContextHelp label={prompt.title}>{prompt.hint}</ContextHelp></div><textarea id={`${id}-${prompt.id}`} name={prompt.id} value={answers[prompt.id]} onChange={event => setAnswers(previous => ({ ...previous, [prompt.id]: event.target.value }))} maxLength={20000} rows={selectedType === "daily" ? 3 : 4} readOnly={pending} /></section>;
  return <form className={`review-form${selectedType === "daily" ? " review-form-daily" : ""}`} action={action}>
    <input type="hidden" name="type" value={selectedType} /><input type="hidden" name="id" value={review?.id ?? ""} /><input type="hidden" name="expectedVersion" value={review?.version ?? 0} /><input type="hidden" name="startsOn" value={date} /><input type="hidden" name="endsOn" value={endsOn} />
    {(selectedType === "daily" ? prompts.slice(0, 2) : prompts).map(question)}
    {selectedType === "daily" && <details className="daily-review-extra"><summary>Mais reflexões (opcional)</summary>{prompts.slice(2).map((prompt, index) => question(prompt, index + 2))}</details>}
    <div className="review-save"><ContextHelp label="Como funciona">Salve o rascunho antes de sair. Ao concluir, suas respostas e o resumo do período serão preservados no histórico.</ContextHelp>{endsOn > today && <p className="field-help">A conclusão fica disponível em {endsOn.split("-").reverse().join("/")}, no último dia do período.</p>}<ActionGroup><button className="button quiet" name="operation" value="save" disabled={pending}>{pending ? "Salvando…" : "Salvar rascunho"}</button><button className="button primary" name="operation" value="complete" disabled={pending || endsOn > today}>{selectedType === "daily" ? "Encerrar dia" : "Concluir revisão"}</button></ActionGroup>{state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}</div>
  </form>;
}
export function ReopenReviewForm({ id, version, type = "weekly" }: { id: string; version: number; type?: ReviewType }) {
  const [state, action, pending] = useActionState(reopenReviewAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><button className="button quiet" disabled={pending}>{pending ? "Reabrindo…" : type === "daily" ? "Reabrir encerramento" : "Reabrir revisão"}</button>{state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}</form>;
}
