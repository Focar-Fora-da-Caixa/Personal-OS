"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Select, Checkbox } from "@/components/ui/form-controls";

import { FormMessage } from "@/components/ui/form-message";

import { useActionState, useState } from "react";
import { GooglePickerButton } from "@/components/integrations/google-picker";
import { initialState, type ActionState } from "@/features/daily/domain";
import { connectSheetsAction, disconnectSheetsAction, pickerAccessAction, selectSheetFileAction, selectSheetTabAction, previewSheetAction, exportSheetCopyAction } from "./actions";
function Feedback({ state }: { state: ActionState }) { return state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>; }
export function SheetsConnectionForm({ active, available }: { active: boolean; available: boolean }) {
  const [state, action, pending] = useActionState(active ? disconnectSheetsAction : connectSheetsAction, initialState);
  return <form action={action}><ActionButton type="submit" variant={active ? "secondary" : 'primary'} disabled={pending || (!active && !available)}>{pending ? "Aguarde…" : active ? "Desconectar Google Sheets" : "Conectar Google Sheets"}</ActionButton><Feedback state={state} /></form>;
}
export function PickSheetButton({ disabled }: { disabled: boolean }) {
  return <GooglePickerButton disabled={disabled} label="Escolher planilha no Google" sheetsOnly access={pickerAccessAction} select={(file, version) => selectSheetFileAction(file.id, version)} />;
}
export function SelectSheetTabForm({ tabs, selected, version, blocked }: { tabs: { sheetId: number; title: string }[]; selected: number | null; version: number; blocked: boolean }) {
  const [value, setValue] = useState(selected === null ? "" : String(selected)), [state, action, pending] = useActionState(selectSheetTabAction, initialState);
  return <Form action={action} className="finance-form"><input name="version" type="hidden" value={version} /><Field>Aba para leitura<Select name="sheetId" value={value} onChange={e => setValue(e.target.value)} required><option value="">Escolher aba da planilha</option>{tabs.map(t => <option key={t.sheetId} value={t.sheetId}>{t.title}</option>)}</Select></Field><ActionButton type="submit" disabled={pending || blocked}>Selecionar aba</ActionButton><Feedback state={state} /></Form>;
}
export function SheetPreviewForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(previewSheetAction, initialState);
  return <form action={action}><ActionButton variant="primary" type="submit" disabled={pending || disabled}>{pending ? "Lendo planilha…" : "Ler aba e conferir alterações"}</ActionButton><Feedback state={state} /></form>;
}
export function SheetExportForm({ requestId, version, resume }: { requestId: string; version: number; resume: boolean }) {
  const [state, action, pending] = useActionState(exportSheetCopyAction, initialState);
  return <Form action={action} className="finance-form"><input name="requestId" type="hidden" value={requestId} /><input name="version" type="hidden" value={version} /><Field layout="choice" className="check-choice"><Checkbox name="confirm" value="yes" required />Confirmo o envio do planejamento atual para uma nova aba neste arquivo.</Field><ActionButton variant="primary" type="submit" disabled={pending}>{pending ? "Conferindo exportação…" : resume ? "Retomar exportação" : "Criar nova aba com uma cópia"}</ActionButton><Feedback state={state} /></Form>;
}
