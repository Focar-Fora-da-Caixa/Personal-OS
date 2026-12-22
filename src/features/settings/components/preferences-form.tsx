"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Select, Input } from "@/components/ui/form-controls";

import { ContextHelp } from "@/components/ui/context-help";


import { useActionState } from "react";
import { savePreferences } from "../actions";
import type { PreferencesFormState } from "../schemas";

type Preferences = { theme: "system" | "light" | "dark"; timezone: string; weekStartsOn: number; version: number };
const initialState: PreferencesFormState = { message: "", status: "idle" };

export function PreferencesForm({ values }: { values: Preferences }) {
  const [state, action, pending] = useActionState(savePreferences, initialState);
  return <Form variant="preferences" action={action}>
    <input type="hidden" name="expectedVersion" value={values.version} />
    <Field htmlFor="theme">Aparência<Select id="theme" name="theme" defaultValue={values.theme}><option value="system">Seguir o dispositivo</option><option value="light">Claro</option><option value="dark">Escuro</option></Select></Field>
    <div className="field-with-help"><Field htmlFor="timezone">Fuso horário<Input id="timezone" name="timezone" defaultValue={values.timezone} required maxLength={80} aria-describedby="timezone-help" /></Field><ContextHelp label="Fuso horário" id="timezone-help">Por exemplo, America/Sao_Paulo.</ContextHelp></div>
    <Field htmlFor="weekStartsOn">A semana começa em<Select id="weekStartsOn" name="weekStartsOn" defaultValue={values.weekStartsOn}>{["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"].map((day, index) => <option key={day} value={index}>{day}</option>)}</Select></Field>
    <div><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar preferências"}</ActionButton></div>
    {state.message && <FormMessage tone={state.status === "error" ? "error" : "success"} role="status">{state.message}</FormMessage>}
  </Form>;
}
