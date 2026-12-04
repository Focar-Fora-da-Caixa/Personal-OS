"use client";
import { useActionState } from "react";
import type { ActionState } from "@/features/daily/domain";
import { connectCalendarAction, disconnectCalendarAction, selectCalendarsAction } from "../actions";
import type { CalendarSource } from "../api";
const initial: ActionState = { status: "idle", message: "" };
function Feedback({ state }: { state: ActionState }) { return state.message ? <p role={state.status === "error" ? "alert" : "status"} className="field-help">{state.message}</p> : null; }
export function ConnectionForm({ connected = false, reconnect = false }: { connected?: boolean; reconnect?: boolean }) {
  const [state, action, pending] = useActionState(connected ? disconnectCalendarAction : connectCalendarAction, initial);
  return <form action={action}><button className={`button ${connected ? "quiet" : "primary"}`} disabled={pending}>{pending ? "Aguarde…" : connected ? "Desconectar no app" : reconnect ? "Reconectar Google Calendar" : "Conectar Google Calendar"}</button><Feedback state={state} /></form>;
}
export function CalendarSelectionForm({ calendars, selected, version }: { calendars: CalendarSource[]; selected: string[]; version: number }) {
  const [state, action, pending] = useActionState(selectCalendarsAction, initial);
  return <form action={action} className="calendar-selection"><input type="hidden" name="version" value={version} /><fieldset disabled={pending}><legend>Quais calendários entram na sua semana?</legend><p className="panel-copy">Selecione até cinco. O app apenas consulta os eventos.</p>{calendars.length === 0 && <p>Nenhum calendário disponível nesta conta.</p>}{calendars.map(c => <label key={c.calendarId} className="calendar-choice"><input type="checkbox" name="calendarId" value={c.calendarId} defaultChecked={selected.includes(c.calendarId)} disabled={!c.readable} /><span><strong>{c.title}</strong>{!c.readable && <small>Compartilhado apenas como livre/ocupado; detalhes indisponíveis.</small>}</span></label>)}<div className="form-actions"><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar calendários"}</button></div></fieldset><Feedback state={state} /></form>;
}
