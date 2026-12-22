"use client";
import { ActionButton } from "@/components/ui/action-button";

import { FormMessage } from "@/components/ui/form-message";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { initialState, type ActionState } from "@/features/daily/domain";
function Feedback({ state }: { state: ActionState }) { return state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>; }
type PickerResult = { action?: string; docs?: { id?: string; resourceKey?: string }[] };
type PickerInstance = { setVisible: (visible: boolean) => void; dispose: () => void };
type DocsView = { setMimeTypes: (mime: string) => DocsView; setMode: (mode: string) => DocsView; setIncludeFolders: (include: boolean) => DocsView; setSelectFolderEnabled: (enabled: boolean) => DocsView };
type PickerBuilder = { addView: (view: DocsView) => PickerBuilder; setOAuthToken: (token: string) => PickerBuilder; setDeveloperKey: (key: string) => PickerBuilder; setAppId: (id: string) => PickerBuilder; setOrigin: (origin: string) => PickerBuilder; setLocale: (locale: string) => PickerBuilder; setCallback: (callback: (result: PickerResult) => void) => PickerBuilder; build: () => PickerInstance };
type PickerWindow = Window & { gapi?: { load: (name: string, callback: () => void) => void }; google?: { picker: { DocsViewMode: { LIST: string }; DocsView: new () => DocsView; PickerBuilder: new () => PickerBuilder } } };
let library: Promise<void> | undefined;
function loadPicker() {
  return library ??= new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Picker timeout")), 15000);
    const load = () => { const api = (window as PickerWindow).gapi; if (!api) { clearTimeout(timer); reject(new Error("Picker unavailable")); return; } api.load("picker", () => { clearTimeout(timer); resolve(); }); };
    if ((window as PickerWindow).gapi) load();
    else { const script = document.createElement("script"); script.src = "https://apis.google.com/js/api.js"; script.async = true; script.onload = load; script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error("Picker unavailable")); }; document.head.append(script); }
  }).catch(error => { library = undefined; throw error; });
}
type Access = { ok: true; token: string; version: number; apiKey: string; appId: string; origin: string } | { ok: false; message: string };
export function GooglePickerButton({ disabled, label, sheetsOnly = false, access, select, selectedPath }: {
  disabled: boolean; label: string; sheetsOnly?: boolean; access: () => Promise<Access>;
  select: (file: { id: string; resourceKey?: string }, version: number) => Promise<ActionState & { id?: string }>; selectedPath?: string;
}) {
  const router = useRouter(), [pending, setPending] = useState(false), [state, setState] = useState<ActionState>(initialState), picker = useRef<PickerInstance | null>(null), mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; picker.current?.dispose(); }; }, []);
  async function open() {
    setPending(true); setState(initialState);
    try {
      const grant = await access(); if (!grant.ok) throw new Error();
      await loadPicker(); if (!mounted.current) return;
      const api = (window as PickerWindow).google?.picker; if (!api) throw new Error();
      picker.current?.dispose();
      picker.current = new api.PickerBuilder().addView(sheetsOnly ? new api.DocsView().setMode(api.DocsViewMode.LIST).setMimeTypes("application/vnd.google-apps.spreadsheet") : new api.DocsView().setMode(api.DocsViewMode.LIST).setIncludeFolders(true).setSelectFolderEnabled(true)).setAppId(grant.appId).setDeveloperKey(grant.apiKey).setOAuthToken(grant.token).setOrigin(grant.origin).setLocale("pt-BR").setCallback(async data => {
        if (!mounted.current || !["picked", "cancel"].includes(data.action ?? "")) return;
        try { if (data.action === "picked") { const id = data.docs?.[0]?.id; if (!id) throw new Error(); const result = await select({ id, resourceKey: data.docs?.[0]?.resourceKey }, grant.version); if (mounted.current) { setState(result); if (result.status === "success" && result.id && selectedPath) router.push(selectedPath + result.id); else router.refresh(); } } }
        catch { if (mounted.current) setState({ status: "error", message: "Não foi possível selecionar o arquivo. Tente novamente." }); }
        finally { if (mounted.current) setPending(false); picker.current?.dispose(); picker.current = null; }
      }).build(); picker.current.setVisible(true);
    } catch { if (mounted.current) { setPending(false); setState({ status: "error", message: "Não foi possível abrir o Google Picker. Confira a conexão e tente novamente." }); } }
  }
  return <div><ActionButton variant="primary" type="button" disabled={disabled || pending} onClick={open}>{pending ? "Selecionando…" : label}</ActionButton><Feedback state={state} /></div>;
}
