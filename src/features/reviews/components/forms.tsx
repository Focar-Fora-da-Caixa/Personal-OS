"use client";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useId, useState } from "react";
import type { reviews } from "@/lib/db/schema";
import { initialState } from "@/features/daily/domain";
import { useUnsavedChanges } from "@/hooks/use-unsaved-changes";
import { emptyReviewAnswers, reviewPrompts } from "../domain";
import { saveReviewAction, reopenReviewAction } from "../actions";

export function ReviewForm({ review, date, endsOn, today }: { review?: typeof reviews.$inferSelect; date: string; endsOn: string; today: string }) {
  const [state, action, pending] = useActionState(saveReviewAction, initialState);
  const [answers, setAnswers] = useState({ ...(review?.answers ?? emptyReviewAnswers) });
  const id = useId();
  useUnsavedChanges(!pending && JSON.stringify(answers) !== JSON.stringify(review?.answers ?? emptyReviewAnswers));
  return <form className="review-form" action={action}>
    <input type="hidden" name="id" value={review?.id ?? ""} /><input type="hidden" name="expectedVersion" value={review?.version ?? 0} /><input type="hidden" name="startsOn" value={date} /><input type="hidden" name="endsOn" value={endsOn} />
    {reviewPrompts.map((prompt, index) => <section className="review-question" key={prompt.id}><span className="value-number" aria-hidden="true">0{index + 1}</span><label htmlFor={`${id}-${prompt.id}`}>{prompt.title}</label><p id={`${id}-${prompt.id}-help`}>{prompt.hint}</p><textarea id={`${id}-${prompt.id}`} aria-describedby={`${id}-${prompt.id}-help`} name={prompt.id} value={answers[prompt.id]} onChange={event => setAnswers(previous => ({ ...previous, [prompt.id]: event.target.value }))} maxLength={20000} rows={4} readOnly={pending} /></section>)}
    <div className="review-save"><ContextHelp label="Como funciona">Salve o rascunho antes de sair. Ao concluir, suas respostas e o resumo da semana serão preservados no histórico.</ContextHelp>{endsOn > today && <p className="field-help">A conclusão fica disponível em {endsOn.split("-").reverse().join("/")}, no último dia da semana.</p>}<div className="form-actions"><button className="button quiet" name="operation" value="save" disabled={pending}>{pending ? "Salvando…" : "Salvar rascunho"}</button><button className="button primary" name="operation" value="complete" disabled={pending || endsOn > today}>Concluir revisão</button></div>{state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}</div>
  </form>;
}
export function ReopenReviewForm({ id, version }: { id: string; version: number }) {
  const [state, action, pending] = useActionState(reopenReviewAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="expectedVersion" value={version} /><button className="button quiet" disabled={pending}>{pending ? "Reabrindo…" : "Reabrir revisão"}</button>{state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}</form>;
}
