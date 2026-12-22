"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Textarea } from "@/components/ui/form-controls";

import { ContextHelp } from "@/components/ui/context-help";

import { useActionState, useId, useRef } from "react";
import { Archive, ArchiveRestore } from "lucide-react";
import type { areas } from "@/lib/db/schema";
import { initialState } from "@/features/daily/domain";
import { areaAction, areaStateAction } from "../actions";

export function AreaForm({ area, position, total }: { area?: typeof areas.$inferSelect; position: number; total: number }) {
  const form = useRef<HTMLFormElement>(null);
  const positionHelp = useId();
  const [state, action, pending] = useActionState(async (previous: typeof initialState, data: FormData) => {
    const result = await areaAction(previous, data);
    if (!area && result.status === "success") form.current?.reset();
    return result;
  }, initialState);
  return <Form ref={form} action={action} aria-label={area ? `Editar ${area.name}` : "Nova área"}>
    <input type="hidden" name="id" value={area?.id ?? ""} /><input type="hidden" name="expectedVersion" value={area?.version ?? 0} />
    <Field>Nome da área<Input name="name" required maxLength={120} defaultValue={area?.name ?? ""} placeholder="Ex.: Comunidade" /></Field>
    <Field>O que esta área representa<Textarea name="description" rows={3} maxLength={20000} defaultValue={area?.description ?? ""} /></Field>
    <Field>Posição na lista<Input aria-describedby={positionHelp} name="position" type="number" min={1} max={Math.max(1, total)} required defaultValue={position} /></Field><ContextHelp label="Como funciona" id={positionHelp}>A ordem também aparece no Início e nas opções dos formulários.</ContextHelp>
    <ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : area ? "Salvar área" : "Criar área"}</ActionButton>
    {state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}
  </Form>;
}
export function AreaStateForm({ area }: { area: typeof areas.$inferSelect }) {
  const [state, action, pending] = useActionState(areaStateAction, initialState);
  const Icon = area.archivedAt ? ArchiveRestore : Archive;
  return <form action={action} className="area-state-form">
    <input type="hidden" name="id" value={area.id} /><input type="hidden" name="expectedVersion" value={area.version} /><input type="hidden" name="operation" value={area.archivedAt ? "restore" : "archive"} />
    <ActionButton type="submit" disabled={pending}><Icon size={15} aria-hidden="true" />{pending ? "Salvando…" : area.archivedAt ? "Restaurar área" : "Arquivar área"}</ActionButton>
    {state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}
  </form>;
}
