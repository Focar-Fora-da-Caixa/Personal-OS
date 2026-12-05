"use client";
import { useId, type ReactNode } from "react";
import { Info, X } from "lucide-react";

export function ContextHelp({ label = "Como funciona", id, children }: { label?: string; id?: string; children: ReactNode }) {
  const generatedId = useId(), panelId = `${generatedId}-help`, headingId = `${generatedId}-heading`;
  return <span className="context-help" id={id}>
    <button type="button" className="help-trigger" popoverTarget={panelId} aria-label={`Ajuda: ${label}`} aria-haspopup="dialog"><Info size={17} aria-hidden="true" /></button>
    <span id={panelId} popover="auto" className="context-help-panel" role="dialog" aria-labelledby={headingId}>
      <span className="help-heading"><strong id={headingId}><span className="sr-only">Ajuda: </span>{label}</strong><button type="button" className="help-close" popoverTarget={panelId} popoverTargetAction="hide" aria-label="Fechar ajuda"><X size={18} aria-hidden="true" /></button></span>
      <span className="help-body">{children}</span>
    </span>
  </span>;
}
