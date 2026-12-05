"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { initialState, type ActionState } from "@/features/daily/domain";
import { connectSheetsAction, disconnectSheetsAction, pickerAccessAction, selectSheetFileAction, selectSheetTabAction, previewSheetAction, exportSheetCopyAction } from "./actions";
function Feedback({ state }: { state: ActionState }) { return state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>; }
export function SheetsConnectionForm({ active, available }: { active: boolean; available: boolean }) {
  const [state, action, pending] = useActionState(active ? disconnectSheetsAction : connectSheetsAction, initialState);
  return <form action={action}><button className={`button ${active ? 'quiet' : 'primary'}`} disabled={pending || (!active && !available)}>{pending ? "Aguarde…" : active ? "Desconectar Google Sheets" : "Conectar Google Sheets"}</button><Feedback state={state} /></form>;
}
type PickerResult = { action?: string; docs?: { id?: string }[] };
type PickerInstance = { setVisible: (visible: boolean) => void; dispose: () => void };
type DocsView = { setMimeTypes: (mime: string) => DocsView };
type PickerBuilder = { addView: (view: DocsView) => PickerBuilder; setOAuthToken: (token: string) => PickerBuilder; setDeveloperKey: (key: string) => PickerBuilder; setAppId: (id: string) => PickerBuilder; setOrigin: (origin: string) => PickerBuilder; setLocale: (locale: string) => PickerBuilder; setCallback: (callback: (result: PickerResult) => void) => PickerBuilder; build: () => PickerInstance };
type PickerWindow = Window & { gapi?: { load: (name: string, callback: () => void) => void }; google?: { picker: { DocsView: new () => DocsView; PickerBuilder: new () => PickerBuilder } } };
let library: Promise<void> | undefined;
function loadPicker() {
  return library ??= new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Picker timeout")), 15000);
    const load = () => { const api = (window as PickerWindow).gapi; if (!api) { clearTimeout(timer); reject(new Error("Picker unavailable")); return; } api.load("picker", () => { clearTimeout(timer); resolve(); }); };
    if ((window as PickerWindow).gapi) load();
    else { const script = document.createElement("script"); script.src = "https://apis.google.com/js/api.js"; script.async = true; script.onload = load; script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Picker unavailable")); }; document.head.append(script); }
  }).catch(error => { library = undefined; throw error; });
}
export function PickSheetButton({ disabled }: { disabled: boolean }) {
  const router = useRouter(), [pending, setPending] = useState(false), [state, setState] = useState<ActionState>(initialState), picker = useRef<PickerInstance | null>(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; picker.current?.dispose(); }; }, []);
  async function open() {
    setPending(true); setState(initialState);
    try {
      const access = await pickerAccessAction(); if (!access.ok) throw new Error();
      await loadPicker(); if (!mounted.current) return;
      const api = (window as PickerWindow).google?.picker; if (!api) throw new Error();
      picker.current?.dispose();
      picker.current = new api.PickerBuilder().addView(new api.DocsView().setMimeTypes("application/vnd.google-apps.spreadsheet")).setAppId(access.appId).setDeveloperKey(access.apiKey).setOAuthToken(access.token).setOrigin(access.origin).setLocale("pt-BR").setCallback(async data => {
        if (!mounted.current || !["picked", "cancel"].includes(data.action ?? "")) return;
        try { if (data.action === "picked") { const id = data.docs?.[0]?.id; if (!id) throw new Error(); const result = await selectSheetFileAction(id, access.version); if (mounted.current) { setState(result); router.refresh(); } } }
        catch { if (mounted.current) setState({ status: "error", message: "Não foi possível selecionar o arquivo. Tente novamente." }); }
        finally { if (mounted.current) setPending(false); picker.current?.dispose(); picker.current = null; }
      }).build(); picker.current.setVisible(true);
    } catch { if (mounted.current) { setPending(false); setState({ status: "error", message: "Não foi possível abrir o Google Picker. Confira a conexão e tente novamente." }); } }
  }
  return <div><button type="button" className="button primary" disabled={disabled || pending} onClick={open}>{pending ? "Selecionando…" : "Escolher planilha no Google"}</button><Feedback state={state} /></div>;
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
