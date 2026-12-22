"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Select } from "@/components/ui/form-controls";

import { ActionGroup } from "@/components/ui/action-group";

import { useActionState, useEffect, useState } from "react";
import { ContextHelp } from "@/components/ui/context-help";
import { navigationLinks } from "@/components/layout/navigation";
import type { PreferencesFormState } from "@/features/settings/schemas";
import { saveFavorites, saveNickname } from "../actions";
import { defaultFavorites, mobileFavorites } from "../domain";

const initial: PreferencesFormState = { status: "idle", message: "" };
export function NicknameForm({ nickname, version, onSaved }: { nickname: string | null; version: number; onSaved?: () => void }) {
  const [state, action, pending] = useActionState(saveNickname, initial);
  useEffect(() => { if (state.status === "success") onSaved?.(); }, [state.status, onSaved]);
  return <Form variant="preferences" action={action}><input type="hidden" name="expectedVersion" value={version} /><Field>Apelido<Input aria-label="Apelido" name="nickname" defaultValue={nickname ?? ""} required minLength={1} maxLength={40} autoComplete="nickname" /></Field><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar apelido"}</ActionButton>{state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}</Form>;
}
export function FavoritesForm({ favorites, version }: { favorites: string[] | null; version: number }) {
  const [selected, setSelected] = useState(() => mobileFavorites(favorites));
  const [state, action, pending] = useActionState(saveFavorites, initial);
  return <Form variant="preferences" action={action}><input type="hidden" name="expectedVersion" value={version} />
    <div className="favorite-fields">{Array.from({ length: 4 }, (_, index) => {
      const item = navigationLinks.find(link => link.href === selected[index]), Icon = item?.icon;
      return <Field key={index}><span className="favorite-label">{Icon && <Icon size={18} aria-hidden="true" />}Atalho {index + 1}</span><Select aria-label={`Atalho ${index + 1}`} name="favorites" value={selected[index] ?? ""} onChange={event => setSelected(previous => Array.from({ length: 4 }, (_, position) => position === index ? event.target.value : previous[position] ?? ""))}><option value="">Sem atalho</option>{navigationLinks.map(link => <option key={link.href} value={link.href} disabled={selected.some((value, position) => value === link.href && position !== index)}>{link.label}</option>)}</Select></Field>;
    })}</div>
    <ActionGroup><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar atalhos"}</ActionButton><ActionButton type="button" disabled={pending} onClick={() => setSelected([...defaultFavorites])}>Restaurar padrão</ActionButton><ContextHelp label="Atalhos do celular">Escolha de um a quatro atalhos, na ordem em que devem aparecer. O botão Mais mantém o acesso a todas as telas.</ContextHelp></ActionGroup>
    {state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}
  </Form>;
}
