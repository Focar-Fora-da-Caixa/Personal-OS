"use client";
import { Form, Field, Input, Checkbox, Textarea } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";
import { ActionGroup } from "@/components/ui/action-group";

import { useActionState } from "react";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { ContextHelp } from "@/components/ui/context-help";
import { initialState } from "@/features/daily/domain";
import type { EventDraft } from "../write-domain";
import { authorizeCalendarWriteAction, deleteCalendarEventAction, saveCalendarEventAction } from "../write-actions";

export function CalendarWriteAuthorization() {
  const [state, action, pending] = useActionState(authorizeCalendarWriteAction, initialState);
  return <form action={action}><ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Abrindo Google…" : "Autorizar criação e edição"}</ActionButton><ContextHelp label="Edição do Google Calendar">Esta permissão é opcional e separada do login. Você poderá criar e alterar eventos nos calendários Google selecionados em que tem acesso de escrita. O iCloud continua disponível para leitura.</ContextHelp></ActionGroup>{state.message && <FormMessage tone="error" role="status">{state.message}</FormMessage>}</form>;
}
export function CalendarEventForm({ ticket, initial, editing, recurring }: { ticket: string; initial: EventDraft; editing: boolean; recurring: boolean }) {
  const { draft, setDraft, state, action, submit, disabled, pending } = useVersionedForm(initial, 0, saveCalendarEventAction);
  const changeAllDay = (allDay: boolean) => setDraft(previous => ({ ...previous, allDay, start: allDay ? previous.start.slice(0, 10) : previous.start.slice(0, 10) + "T09:00", end: allDay ? previous.end.slice(0, 10) : previous.end.slice(0, 10) + "T10:00" }));
  return <Form className="calendar-event-form" action={action} onSubmit={submit}><input type="hidden" name="ticket" value={ticket} /><fieldset disabled={disabled} className="calendar-event-fields">
    <Field>Título do evento<Input name="title" value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} required maxLength={240} /></Field>
    <Field layout="choice" className="checkbox-label"><Checkbox name="allDay" value="yes" checked={draft.allDay} onChange={e => changeAllDay(e.target.checked)} />Dia inteiro</Field>
    <div className="field-pair"><Field>Início<Input name="start" type={draft.allDay ? "date" : "datetime-local"} value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} min={draft.allDay ? "1900-01-01" : "1900-01-01T00:00"} max={draft.allDay ? "2199-12-31" : "2199-12-31T23:59"} required /></Field><Field>{draft.allDay ? "Último dia" : "Término"}<Input name="end" type={draft.allDay ? "date" : "datetime-local"} value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} min={draft.allDay ? "1900-01-01" : "1900-01-01T00:00"} max={draft.allDay ? "2199-12-31" : "2199-12-31T23:59"} required /></Field></div>
    <Field>Local<Input name="location" value={draft.location} onChange={e => setDraft({ ...draft, location: e.target.value })} maxLength={500} /></Field><Field>Descrição<Textarea name="description" value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} maxLength={20000} rows={4} /></Field>
    </fieldset>{recurring && <p className="field-help">Esta alteração afeta somente esta ocorrência.</p>}<ActionButton variant="primary" type="submit" disabled={disabled}>{pending ? "Salvando no Google…" : editing ? "Salvar evento" : "Criar evento"}</ActionButton>{state.message && <FormMessage tone="error" role="alert">{state.message}</FormMessage>}</Form>;
}
export function DeleteCalendarEvent({ ticket, recurring }: { ticket: string; recurring: boolean }) {
  const [state, action, pending] = useActionState(deleteCalendarEventAction, initialState);
  return <details className="calendar-event-removal"><summary>Excluir {recurring ? "esta ocorrência" : "evento"}</summary><Form action={action}><input type="hidden" name="ticket" value={ticket} /><Field layout="choice" className="checkbox-label"><Checkbox name="confirm" value="yes" required />Confirmo a exclusão {recurring ? "desta ocorrência" : "deste evento"} no Google Calendar.</Field><ActionButton type="submit" variant="danger" disabled={pending}>{pending ? "Excluindo…" : "Excluir do Google Calendar"}</ActionButton>{state.message && <FormMessage tone="error" role="alert">{state.message}</FormMessage>}</Form></details>;
}
