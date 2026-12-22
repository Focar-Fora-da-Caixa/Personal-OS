"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Select, Checkbox } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

import { ActionGroup } from "@/components/ui/action-group";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { GooglePickerButton } from "@/components/integrations/google-picker";
import { ContextHelp } from "@/components/ui/context-help";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { useHydrated } from "@/hooks/use-hydrated";
import { initialState, type ActionState } from "@/features/daily/domain";
import { pickerAccessAction, disconnectSheetsAction } from "@/features/sheets/actions";
import { connectDriveAction, refreshDriveAction, saveDriveAction, saveDriveGroupAction, selectDriveFileAction } from "../actions";
import { shortcutColors, shortcutIcons } from "../domain";
import type { driveOptions, listDriveGroups, readDriveShortcut } from "../repository";

function Status({ state }: { state: ActionState }) { return state.message ? <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage> : null; }
export function DrivePicker({ disabled }: { disabled: boolean }) { return <GooglePickerButton disabled={disabled} label="Adicionar do Google Drive" access={pickerAccessAction} select={selectDriveFileAction} selectedPath="/drive/" />; }
export function DriveConnectionForm({ active, available }: { active: boolean; available: boolean }) {
  const hydrated = useHydrated(), [state, action, pending] = useActionState(active ? disconnectSheetsAction : connectDriveAction, initialState);
  return <form action={action}><ActionGroup><ActionButton type="submit" variant={active ? "secondary" : "primary"} disabled={pending || !hydrated || (!active && !available)}>{pending ? "Aguarde…" : active ? "Desconectar arquivos Google" : "Conectar arquivos Google"}</ActionButton><ContextHelp label="Conexão de arquivos">Drive e Sheets compartilham a conexão de arquivos. Desconectar interrompe ambos no app; os atalhos locais e os arquivos originais são preservados. Somente itens escolhidos no seletor são adicionados aqui.</ContextHelp></ActionGroup><Status state={state} /></form>;
}
const iconLabels = { file: "Arquivo", folder: "Pasta", sheet: "Planilha", music: "Música", briefcase: "Trabalho", book: "Estudo" };
const colorLabels = { blue: "Azul", green: "Verde", amber: "Âmbar", purple: "Roxo", rose: "Rosa", neutral: "Neutro" };
export function DriveShortcutForm({ value, options }: { value: NonNullable<Awaited<ReturnType<typeof readDriveShortcut>>>; options: Awaited<ReturnType<typeof driveOptions>> }) {
  const { shortcut } = value;
  const { draft, setDraft, version, state, action, pending, disabled } = useVersionedForm({ label: shortcut.label, groupId: shortcut.groupId ?? "", icon: shortcut.icon, color: shortcut.color, favorite: shortcut.favorite, showOnHome: shortcut.showOnHome, sortOrder: shortcut.sortOrder, projectIds: value.projectIds, skillIds: value.skillIds }, shortcut.version, saveDriveAction);
  function toggle(key: "projectIds" | "skillIds", id: string, checked: boolean) { setDraft(previous => ({ ...previous, [key]: checked ? [...previous[key], id] : previous[key].filter(value => value !== id) })); }
  return <Form action={action} className="drive-form"><input type="hidden" name="id" value={shortcut.id} /><input type="hidden" name="expectedVersion" value={version} /><fieldset className="drive-fields" disabled={disabled}>
    <Field>Nome do atalho<Input name="label" required maxLength={240} value={draft.label} onChange={event => setDraft({ ...draft, label: event.target.value })} list="drive-shortcut-names" /></Field><datalist id="drive-shortcut-names">{["Dinheiro", "Guitar Rig", "Modo Digital"].map(name => <option key={name} value={name} />)}</datalist>
    <Field>Grupo<Select aria-label="Grupo" name="groupId" value={draft.groupId} onChange={event => setDraft({ ...draft, groupId: event.target.value })}><option value="">Sem grupo</option>{options.groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</Select></Field>
    <div className="field-pair"><Field>Ícone<Select aria-label="Ícone" name="icon" value={draft.icon} onChange={event => setDraft({ ...draft, icon: event.target.value })}>{shortcutIcons.map(icon => <option key={icon} value={icon}>{iconLabels[icon]}</option>)}</Select></Field><Field>Cor<Select aria-label="Cor" name="color" value={draft.color} onChange={event => setDraft({ ...draft, color: event.target.value })}>{shortcutColors.map(color => <option key={color} value={color}>{colorLabels[color]}</option>)}</Select></Field></div>
    <Field>Ordem<Input name="sortOrder" type="number" min={0} max={9999} required value={draft.sortOrder} onChange={event => setDraft({ ...draft, sortOrder: Number(event.target.value) })} /></Field>
    <Field layout="choice" className="checkbox-label"><Checkbox name="favorite" value="yes" checked={draft.favorite} onChange={event => setDraft({ ...draft, favorite: event.target.checked })} />Favorito</Field>
    <Field layout="choice" className="checkbox-label"><Checkbox name="showOnHome" value="yes" checked={draft.showOnHome} onChange={event => setDraft({ ...draft, showOnHome: event.target.checked })} />Mostrar na Home</Field>
    <details className="journal-links"><summary>Vincular projetos e habilidades</summary>{([["projectIds", "Projetos", options.projects], ["skillIds", "Habilidades", options.skills]] as const).map(([key, label, rows]) => <fieldset className="journal-link-group" key={key}><legend>{label}</legend>{rows.map(row => <Field layout="choice" className="checkbox-label" key={row.id}><Checkbox name={key} value={row.id} checked={draft[key].includes(row.id)} onChange={event => toggle(key, row.id, event.target.checked)} />{row.label}{row.archivedAt ? " (arquivado)" : ""}</Field>)}</fieldset>)}</details>
    </fieldset><ActionGroup><ActionButton variant="primary" type="submit" disabled={disabled}>{pending ? "Salvando…" : "Salvar atalho"}</ActionButton><ContextHelp label="Organização do atalho">Nome, cor, ícone, grupo e ordem são locais. Valores de ordem menores aparecem primeiro. A Home mostra até seis atalhos marcados, nessa ordem. Nenhuma dessas alterações modifica o arquivo no Google Drive.</ContextHelp></ActionGroup><Status state={state} /></Form>;
}
type Group = Awaited<ReturnType<typeof listDriveGroups>>[number];
export function DriveGroupForm({ value }: { value?: Group }) {
  const router = useRouter();
  const { draft, setDraft, version, state, action, pending, disabled } = useVersionedForm({ name: value?.name ?? "", sortOrder: value?.sortOrder ?? 0 }, value?.version ?? 0, saveDriveGroupAction);
  useEffect(() => { if (!value && state.status === "success" && state.id) router.replace("/drive/groups/" + state.id); }, [value, state, router]);
  return <Form action={action}><input type="hidden" name="id" value={value?.id ?? ""} /><input type="hidden" name="expectedVersion" value={version} /><fieldset className="drive-fields" disabled={disabled}><Field>Nome do grupo<Input name="name" required maxLength={120} value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></Field><Field>Ordem do grupo<Input name="sortOrder" type="number" min={0} max={9999} required value={draft.sortOrder} onChange={event => setDraft({ ...draft, sortOrder: Number(event.target.value) })} /></Field></fieldset><ActionButton variant="primary" type="submit" disabled={disabled}>{pending ? "Salvando…" : "Salvar grupo"}</ActionButton><Status state={state} /></Form>;
}
export function DriveRefreshButton({ id }: { id: string }) {
  const hydrated = useHydrated(), [state, action, pending] = useActionState(refreshDriveAction, initialState);
  return <form action={action}><input type="hidden" name="id" value={id} /><ActionButton type="submit" disabled={pending || !hydrated}>{pending ? "Conferindo…" : "Atualizar informações"}</ActionButton><Status state={state} /></form>;
}
