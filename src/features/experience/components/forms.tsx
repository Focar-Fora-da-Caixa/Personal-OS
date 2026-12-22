"use client";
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
  return <form action={action} className="preferences-form"><input type="hidden" name="expectedVersion" value={version} /><label>Apelido<input aria-label="Apelido" name="nickname" defaultValue={nickname ?? ""} required minLength={1} maxLength={40} autoComplete="nickname" /></label><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar apelido"}</button>{state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}</form>;
}
export function FavoritesForm({ favorites, version }: { favorites: string[] | null; version: number }) {
  const [selected, setSelected] = useState(() => mobileFavorites(favorites));
  const [state, action, pending] = useActionState(saveFavorites, initial);
  return <form action={action} className="preferences-form"><input type="hidden" name="expectedVersion" value={version} />
    <div className="favorite-fields">{Array.from({ length: 4 }, (_, index) => {
      const item = navigationLinks.find(link => link.href === selected[index]), Icon = item?.icon;
      return <label key={index}><span className="favorite-label">{Icon && <Icon size={18} aria-hidden="true" />}Atalho {index + 1}</span><select aria-label={`Atalho ${index + 1}`} name="favorites" value={selected[index] ?? ""} onChange={event => setSelected(previous => Array.from({ length: 4 }, (_, position) => position === index ? event.target.value : previous[position] ?? ""))}><option value="">Sem atalho</option>{navigationLinks.map(link => <option key={link.href} value={link.href} disabled={selected.some((value, position) => value === link.href && position !== index)}>{link.label}</option>)}</select></label>;
    })}</div>
    <ActionGroup><button className="button primary" disabled={pending}>{pending ? "Salvando…" : "Salvar atalhos"}</button><button className="button quiet" type="button" disabled={pending} onClick={() => setSelected([...defaultFavorites])}>Restaurar padrão</button><ContextHelp label="Atalhos do celular">Escolha de um a quatro atalhos, na ordem em que devem aparecer. O botão Mais mantém o acesso a todas as telas.</ContextHelp></ActionGroup>
    {state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}
  </form>;
}
