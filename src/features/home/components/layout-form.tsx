"use client";
import { ActionGroup } from "@/components/ui/action-group";

import { useState } from "react";
import { ArrowDown, ArrowUp, Award, Compass, CalendarDays, CheckSquare, FolderOpen, Inbox, Sprout, Target, ClipboardCheck, Heart, Wallet, CalendarRange } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { useVersionedForm } from "@/hooks/use-versioned-form";
import { defaultHomeLayout, homeWidgetLabels, moveHomeWidget, normalizeHomeLayout, type HomeLayout } from "../domain";
import { saveHomeLayoutAction } from "../actions";

const icons = { progression: Award, values: Heart, goals: Target, agenda: CalendarDays, files: FolderOpen, capture: Inbox, tasks: CheckSquare, habits: Sprout, areas: Compass, review: ClipboardCheck, finance: Wallet, weekly: CalendarRange };
export function HomeLayoutForm({ value, version: initialVersion }: { value: HomeLayout | null; version: number }) {
  const { draft, setDraft, version, state, action, submit, pending, disabled } = useVersionedForm(normalizeHomeLayout(value), initialVersion, saveHomeLayoutAction);
  const [announcement, setAnnouncement] = useState("");
  function move(id: typeof draft.widgets[number]["id"], direction: -1 | 1) {
    const next = moveHomeWidget(draft, id, direction);
    setDraft(next);
    setAnnouncement(homeWidgetLabels[id] + " na posição " + (next.widgets.findIndex(widget => widget.id === id) + 1) + ".");
  }
  return <form action={action} onSubmit={submit} className="home-layout-form"><input type="hidden" name="expectedVersion" value={version} /><input type="hidden" name="layout" value={JSON.stringify(draft)} />
    <fieldset disabled={disabled} className="home-layout-fields"><div className="home-layout-toolbar"><label>Colunas no desktop<select aria-label="Colunas no desktop" value={draft.columns} onChange={event => setDraft({ ...draft, columns: Number(event.target.value) as 1 | 2 })}><option value={1}>Uma coluna</option><option value={2}>Duas colunas</option></select></label><ContextHelp label="Organizar sua Home">Escolha os blocos e use as setas para mudar a ordem. Metade e Inteiro definem a largura em duas colunas; no celular, todos ocupam a largura disponível. Ocultar não remove seus registros. Restaurar padrão prepara o formulário; use Salvar Home para confirmar.</ContextHelp></div>
    <ol className="home-layout-list">{draft.widgets.map((widget, index) => {
      const Icon = icons[widget.id], label = homeWidgetLabels[widget.id];
      return <li key={widget.id} className={!widget.visible ? "home-layout-hidden" : ""} data-home-setting={widget.id}>
        <div className="home-layout-row"><label className="home-widget-choice"><input className="styled-checkbox" type="checkbox" aria-label={"Mostrar " + label} checked={widget.visible} onChange={event => setDraft({ ...draft, widgets: draft.widgets.map(row => row.id === widget.id ? { ...row, visible: event.target.checked } : row) })} /><Icon size={19} aria-hidden="true" /><span>{label}</span></label><div className="home-layout-arrows"><button className="button quiet" type="button" disabled={index === 0} aria-label={"Mover " + label + " para cima"} onClick={() => move(widget.id, -1)}><ArrowUp size={17} aria-hidden="true" /></button><button className="button quiet" type="button" disabled={index === draft.widgets.length - 1} aria-label={"Mover " + label + " para baixo"} onClick={() => move(widget.id, 1)}><ArrowDown size={17} aria-hidden="true" /></button></div></div>
        <div className="home-layout-size"><span className="home-layout-position">{String(index + 1).padStart(2, "0")}</span><label>Largura<select aria-label={"Largura de " + label} value={widget.width} disabled={!widget.visible || draft.columns === 1} onChange={event => setDraft({ ...draft, widgets: draft.widgets.map(row => row.id === widget.id ? { ...row, width: event.target.value as "full" | "half" } : row) })}><option value="full">Inteiro</option><option value="half">Metade</option></select></label></div>
      </li>;
    })}</ol></fieldset>
    <ActionGroup><button className="button primary" disabled={disabled}>{pending ? "Salvando…" : "Salvar Home"}</button><button type="button" className="button quiet" disabled={disabled} onClick={() => { setDraft(defaultHomeLayout()); setAnnouncement("Padrão preparado para salvar."); }}>Restaurar padrão</button></ActionGroup>
    <p className="sr-only" role="status">{announcement}</p>{state.message && <p role="status" className={state.status === "error" ? "form-error" : "form-success"}>{state.message}</p>}
  </form>;
}
