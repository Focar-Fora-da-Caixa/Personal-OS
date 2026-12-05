"use client";
import { ContextHelp } from "@/components/ui/context-help";


import { useActionState } from "react";
import { savePreferences } from "../actions";
import type { PreferencesFormState } from "../schemas";

type Preferences = { theme: "system" | "light" | "dark"; timezone: string; weekStartsOn: number; version: number };
const initialState: PreferencesFormState = { message: "", status: "idle" };

export function PreferencesForm({ values }: { values: Preferences }) {
  const [state, action, pending] = useActionState(savePreferences, initialState);
  return <form action={action} className="preferences-form">
    <input type="hidden" name="expectedVersion" value={values.version} />
    <label htmlFor="theme">Aparência<select id="theme" name="theme" defaultValue={values.theme}><option value="system">Seguir o dispositivo</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>
    <div className="field-with-help"><label htmlFor="timezone">Fuso horário<input id="timezone" name="timezone" defaultValue={values.timezone} required maxLength={80} aria-describedby="timezone-help" /></label><ContextHelp label="Fuso horário" id="timezone-help">Por exemplo, America/Sao_Paulo.</ContextHelp></div>
    <label htmlFor="weekStartsOn">A semana começa em<select id="weekStartsOn" name="weekStartsOn" defaultValue={values.weekStartsOn}>{["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"].map((day, index) => <option key={day} value={index}>{day}</option>)}</select></label>
    <div><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar preferências"}</button></div>
    {state.message && <p className={state.status === "error" ? "form-error" : "form-success"} role="status">{state.message}</p>}
  </form>;
}
