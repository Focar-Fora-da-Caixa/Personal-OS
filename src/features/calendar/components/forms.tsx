"use client";
import { NativeInlineLink } from "@/components/ui/inline-link";

import { ActionGroup } from "@/components/ui/action-group";

import { PRODUCT_NAME } from "@/lib/product";
import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/features/daily/domain";
import { connectCalendarAction, disconnectCalendarAction, selectCalendarsAction, connectICloudAction, disconnectICloudAction, selectICloudCalendarsAction } from "../actions";
import type { CalendarSource } from "../api";
const initial: ActionState = { status: "idle", message: "" };
function Feedback({ state }: { state: ActionState }) { return state.message ? <p role={state.status === "error" ? "alert" : "status"} className="field-help">{state.message}</p> : null; }
export function ConnectionForm({ connected = false, reconnect = false }: { connected?: boolean; reconnect?: boolean }) {
  const [state, action, pending] = useActionState(connected ? disconnectCalendarAction : connectCalendarAction, initial);
  return <form action={action}><button className={`button ${connected ? "quiet" : "primary"}`} disabled={pending}>{pending ? "Aguarde…" : connected ? "Desconectar no app" : reconnect ? "Reconectar Google Calendar" : "Conectar Google Calendar"}</button><Feedback state={state} /></form>;
}
export function CalendarSelectionForm({ calendars, selected, version, provider = "google" }: { calendars: CalendarSource[]; selected: string[]; version: number; provider?: "google" | "icloud" }) {
  const [state, action, pending] = useActionState(provider === "icloud" ? selectICloudCalendarsAction : selectCalendarsAction, initial);
  return <form action={action} className="calendar-selection"><input type="hidden" name="version" value={version} /><fieldset disabled={pending}><legend>Quais calendários entram na sua semana?</legend><ContextHelp label="Como funciona">Selecione até cinco calendários para visualizar. A edição de eventos Google exige uma autorização adicional.</ContextHelp>{calendars.length === 0 && <p>Nenhum calendário disponível nesta conta.</p>}{calendars.map(c => <label key={c.calendarId} className="calendar-choice"><input type="checkbox" name="calendarId" value={c.calendarId} defaultChecked={selected.includes(c.calendarId)} disabled={!c.readable} /><span><strong>{c.title}</strong>{!c.readable && <small>Compartilhado apenas como livre/ocupado; detalhes indisponíveis.</small>}</span></label>)}<ActionGroup><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar calendários"}</button></ActionGroup></fieldset><Feedback state={state} /></form>;
}

export function ICloudConnectionForm({ version, email, reconnect = false }: { version: number; email: string | null; reconnect?: boolean }) {
  const [state, action, pending] = useActionState(connectICloudAction, initial);
  const password = useRef<HTMLInputElement>(null);
  useEffect(() => { if (state.status !== "idle" && password.current) password.current.value = ""; }, [state]);
  return <form action={action} className="icloud-form"><input type="hidden" name="version" value={version} />
    <label htmlFor="icloud-email">Email da Conta Apple<input id="icloud-email" type="email" name="email" autoComplete="username" maxLength={255} defaultValue={email ?? ""} required /></label>
    <label htmlFor="icloud-password">Senha específica do app<input ref={password} id="icloud-password" type="password" name="password" autoComplete="new-password" placeholder="xxxx-xxxx-xxxx-xxxx" pattern="[a-zA-Z]{4}(-[a-zA-Z]{4}){3}" maxLength={19} required aria-describedby="icloud-password-help" /></label>
    <ContextHelp label="Senha específica do app" id="icloud-password-help">Gere uma senha em <NativeInlineLink href="https://account.apple.com/" target="_blank" rel="noopener noreferrer">Conta Apple → Início de sessão e segurança → Senhas específicas de apps</NativeInlineLink>. Use o nome {PRODUCT_NAME}. Sua conta precisa ter autenticação de dois fatores. Não use a senha principal da Apple.</ContextHelp>
    <button className="button primary" disabled={pending}>{pending ? "Conectando…" : reconnect ? "Reconectar iCloud" : "Conectar iCloud"}</button><Feedback state={state} />
  </form>;
}
export function ICloudDisconnectForm() {
  const [state, action, pending] = useActionState(disconnectICloudAction, initial);
  return <form action={action}><button className="button quiet" disabled={pending}>{pending ? "Desconectando…" : "Desconectar iCloud no app"}</button><Feedback state={state} /></form>;
}
