"use client";
import { ActionLink } from "@/components/ui/action-link";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Circle, Clock3, Settings2, ArrowRight } from "lucide-react";
import type { GuideSummary } from "../domain";
export function GuideBar({ initial }: { initial: GuideSummary }) {
  const [summary, setSummary] = useState(initial), [seen, setSeen] = useState(initial.generatedAt), lastFetch = useRef(0);
  if (seen !== initial.generatedAt) { setSeen(initial.generatedAt); setSummary(initial); }
  useEffect(() => {
    if (!initial.enabled) return;
    const controller = new AbortController(); let busy = false;
    async function refresh() {
      if (busy || document.hidden || !navigator.onLine || Date.now() - lastFetch.current < 15000) return;
      busy = true; lastFetch.current = Date.now();
      try {
        const response = await fetch("/api/v1/guide", { cache: "no-store", credentials: "same-origin", signal: controller.signal });
        if (response.ok) setSummary(await response.json() as GuideSummary);
      } catch { /* Keep the last available guidance; no offline nag. */ }
      finally { busy = false; }
    }
    const interval = setInterval(() => { void refresh(); }, 90000);
    const visible = () => { if (!document.hidden) void refresh(); };
    document.addEventListener("visibilitychange", visible); window.addEventListener("focus", visible);
    return () => { clearInterval(interval); controller.abort(); document.removeEventListener("visibilitychange", visible); window.removeEventListener("focus", visible); };
  }, [initial.enabled]);
  if (!summary.enabled) return null;
  return <aside className="guide-bar" aria-label="Seu próximo passo"><nav className="guide-stages" aria-label="Etapas do guia">{summary.stages.map(stage => { const Icon = stage.state === "success" ? Check : stage.state === "warning" ? Clock3 : Circle; return <Link key={stage.key} href={stage.href} data-tone={stage.state} aria-label={`Guia: ${stage.label}. ${stage.detail}`} aria-current={summary.next?.kind === stage.key ? "step" : undefined}><span className="guide-status-icon"><Icon size={15} aria-hidden="true" /></span><span><strong>{stage.label}</strong><small>{stage.detail}</small></span></Link>; })}</nav><div className="guide-next">{summary.next ? <ActionLink indicator={false}  variant="subtle" href={summary.next.href}>{summary.next.title}<ArrowRight size={15} aria-hidden="true" /></ActionLink> : <ActionLink indicator={false}  variant="subtle" href="/guide">Ver meu guia<ArrowRight size={15} aria-hidden="true" /></ActionLink>}<Link className="guide-settings-link" href="/settings/guide" aria-label="Ajustar horários do guia"><Settings2 size={17} aria-hidden="true" /></Link></div></aside>;
}
