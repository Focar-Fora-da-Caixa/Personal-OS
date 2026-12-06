"use client";
import { useActionState, useState } from "react";
import { GooglePickerButton } from "@/components/integrations/google-picker";
import { initialState, type ActionState } from "@/features/daily/domain";
import { connectSheetsAction, disconnectSheetsAction, pickerAccessAction, selectSheetFileAction, selectSheetTabAction, previewSheetAction, exportSheetCopyAction } from "./actions";
function Feedback({ state }: { state: ActionState }) { return state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>; }
export function SheetsConnectionForm({ active, available }: { active: boolean; available: boolean }) {
  const [state, action, pending] = useActionState(active ? disconnectSheetsAction : connectSheetsAction, initialState);
  return <form action={action}><button className={`button ${active ? 'quiet' : 'primary'}`} disabled={pending || (!active && !available)}>{pending ? "Aguarde…" : active ? "Desconectar Google Sheets" : "Conectar Google Sheets"}</button><Feedback state={state} /></form>;
}
export function PickSheetButton({ disabled }: { disabled: boolean }) {
  return <GooglePickerButton disabled={disabled} label="Escolher planilha no Google" sheetsOnly access={pickerAccessAction} select={(file, version) => selectSheetFileAction(file.id, version)} />;
}
export function SelectSheetTabForm({ tabs, selected, version, blocked }: { tabs: { sheetId: number; title: string }[]; selected: number | null; version: number; blocked: boolean }) {
  const [value, setValue] = useState(selected === null ? "" : String(selected)), [state, action, pending] = useActionState(selectSheetTabAction, initialState);
  return <form action={action} className="entry-form finance-form"><input name="version" type="hidden" value={version} /><label>Aba para leitura<select name="sheetId" value={value} onChange={e => setValue(e.target.value)} required><option value="">Escolher aba da planilha</option>{tabs.map(t => <option key={t.sheetId} value={t.sheetId}>{t.title}</option>)}</select></label><button className="button quiet" disabled={pending || blocked}>Selecionar aba</button><Feedback state={state} /></form>;
}
export function SheetPreviewForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(previewSheetAction, initialState);
  return <form action={action}><button className="button primary" disabled={pending || disabled}>{pending ? "Lendo planilha…" : "Ler aba e conferir alterações"}</button><Feedback state={state} /></form>;
}
export function SheetExportForm({ requestId, version, resume }: { requestId: string; version: number; resume: boolean }) {
  const [state, action, pending] = useActionState(exportSheetCopyAction, initialState);
  return <form action={action} className="entry-form finance-form"><input name="requestId" type="hidden" value={requestId} /><input name="version" type="hidden" value={version} /><label className="check-choice"><input type="checkbox" name="confirm" value="yes" required />Confirmo o envio do planejamento atual para uma nova aba neste arquivo.</label><button className="button primary" disabled={pending}>{pending ? "Conferindo exportação…" : resume ? "Retomar exportação" : "Criar nova aba com uma cópia"}</button><Feedback state={state} /></form>;
}
