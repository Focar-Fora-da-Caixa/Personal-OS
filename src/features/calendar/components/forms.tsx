"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Field, Checkbox, Input } from "@/components/ui/form-controls";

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
  return <form action={action}><ActionButton type="submit" variant={connected ? "secondary" : "primary"} disabled={pending}>{pending ? "Aguarde…" : connected ? "Desconectar no app" : reconnect ? "Reconectar Google Calendar" : "Conectar Google Calendar"}</ActionButton><Feedback state={state} /></form>;
}
export function CalendarSelectionForm({ calendars, selected, version, provider = "google" }: { calendars: CalendarSource[]; selected: string[]; version: number; provider?: "google" | "icloud" }) {
  const [state, action, pending] = useActionState(provider === "icloud" ? selectICloudCalendarsAction : selectCalendarsAction, initial);
  return <form action={action} className="calendar-selection"><input type="hidden" name="version" value={version} /><fieldset disabled={pending}><legend>Quais calendários entram na sua semana?</legend><ContextHelp label="Como funciona">Selecione até cinco calendários para visualizar. A edição de eventos Google exige uma autorização adicional.</ContextHelp>{calendars.length === 0 && <p>Nenhum calendário disponível nesta conta.</p>}{calendars.map(c => <Field layout="choice" key={c.calendarId} className="calendar-choice"><Checkbox name="calendarId" value={c.calendarId} defaultChecked={selected.includes(c.calendarId)} disabled={!c.readable} /><span><strong>{c.title}</strong>{!c.readable && <small>Compartilhado apenas como livre/ocupado; detalhes indisponíveis.</small>}</span></Field>)}<ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar calendários"}</ActionButton></ActionGroup></fieldset><Feedback state={state} /></form>;
}

export function ICloudConnectionForm({ version, email, reconnect = false }: { version: number; email: string | null; reconnect?: boolean }) {
  const [state, action, pending] = useActionState(connectICloudAction, initial);
  const password = useRef<HTMLInputElement>(null);
  useEffect(() => { if (state.status !== "idle" && password.current) password.current.value = ""; }, [state]);
  return <form action={action} className="icloud-form"><input type="hidden" name="version" value={version} />
    <Field htmlFor="icloud-email">Email da Conta Apple<Input id="icloud-email" type="email" name="email" autoComplete="username" maxLength={255} defaultValue={email ?? ""} required /></Field>
    <Field htmlFor="icloud-password">Senha específica do app<Input ref={password} id="icloud-password" type="password" name="password" autoComplete="new-password" placeholder="xxxx-xxxx-xxxx-xxxx" pattern="[a-zA-Z]{4}(-[a-zA-Z]{4}){3}" maxLength={19} required aria-describedby="icloud-password-help" /></Field>
    <ContextHelp label="Senha específica do app" id="icloud-password-help">Gere uma senha em <NativeInlineLink href="https://account.apple.com/" target="_blank" rel="noopener noreferrer">Conta Apple → Início de sessão e segurança → Senhas específicas de apps</NativeInlineLink>. Use o nome {PRODUCT_NAME}. Sua conta precisa ter autenticação de dois fatores. Não use a senha principal da Apple.</ContextHelp>
    <ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Conectando…" : reconnect ? "Reconectar iCloud" : "Conectar iCloud"}</ActionButton><Feedback state={state} />
  </form>;
}
export function ICloudDisconnectForm() {
  const [state, action, pending] = useActionState(disconnectICloudAction, initial);
  return <form action={action}><ActionButton type="submit" disabled={pending}>{pending ? "Desconectando…" : "Desconectar iCloud no app"}</ActionButton><Feedback state={state} /></form>;
}
