"use client";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";

import { Field, Select, Checkbox } from "@/components/ui/form-controls";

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
    <fieldset disabled={disabled} className="home-layout-fields"><div className="home-layout-toolbar"><Field>Colunas no desktop<Select aria-label="Colunas no desktop" value={draft.columns} onChange={event => setDraft({ ...draft, columns: Number(event.target.value) as 1 | 2 })}><option value={1}>Uma coluna</option><option value={2}>Duas colunas</option></Select></Field><ContextHelp label="Organizar sua Home">Escolha os blocos e use as setas para mudar a ordem. Metade e Inteiro definem a largura em duas colunas; no celular, todos ocupam a largura disponível. Ocultar não remove seus registros. Restaurar padrão prepara o formulário; use Salvar Home para confirmar.</ContextHelp></div>
    <ol className="home-layout-list">{draft.widgets.map((widget, index) => {
      const Icon = icons[widget.id], label = homeWidgetLabels[widget.id];
      return <li key={widget.id} className={!widget.visible ? "home-layout-hidden" : ""} data-home-setting={widget.id}>
        <div className="home-layout-row"><Field layout="choice" className="home-widget-choice"><Checkbox className="styled-checkbox" aria-label={"Mostrar " + label} checked={widget.visible} onChange={event => setDraft({ ...draft, widgets: draft.widgets.map(row => row.id === widget.id ? { ...row, visible: event.target.checked } : row) })} /><Icon size={19} aria-hidden="true" /><span>{label}</span></Field><div className="home-layout-arrows"><ActionButton type="button" disabled={index === 0} aria-label={"Mover " + label + " para cima"} onClick={() => move(widget.id, -1)}><ArrowUp size={17} aria-hidden="true" /></ActionButton><ActionButton type="button" disabled={index === draft.widgets.length - 1} aria-label={"Mover " + label + " para baixo"} onClick={() => move(widget.id, 1)}><ArrowDown size={17} aria-hidden="true" /></ActionButton></div></div>
        <div className="home-layout-size"><span className="home-layout-position">{String(index + 1).padStart(2, "0")}</span><Field>Largura<Select aria-label={"Largura de " + label} value={widget.width} disabled={!widget.visible || draft.columns === 1} onChange={event => setDraft({ ...draft, widgets: draft.widgets.map(row => row.id === widget.id ? { ...row, width: event.target.value as "full" | "half" } : row) })}><option value="full">Inteiro</option><option value="half">Metade</option></Select></Field></div>
      </li>;
    })}</ol></fieldset>
    <ActionGroup><ActionButton variant="primary" type="submit" disabled={disabled}>{pending ? "Salvando…" : "Salvar Home"}</ActionButton><ActionButton type="button" disabled={disabled} onClick={() => { setDraft(defaultHomeLayout()); setAnnouncement("Padrão preparado para salvar."); }}>Restaurar padrão</ActionButton></ActionGroup>
    <p className="sr-only" role="status">{announcement}</p>{state.message && <FormMessage role="status" tone={state.status === "error" ? "error" : "success"}>{state.message}</FormMessage>}
  </form>;
}
