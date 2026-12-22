"use client";
import { ActionButton } from "@/components/ui/action-button";

import { ActionGroup } from "@/components/ui/action-group";

import { PRODUCT_FILE_PREFIX } from "@/lib/product";
import { useHydrated } from "@/hooks/use-hydrated";
import { Download } from "lucide-react";
import { useState } from "react";

export function ExportDownloads() {
  const hydrated = useHydrated();
  const [pending, setPending] = useState<string | null>(null), [message, setMessage] = useState("");
  async function download(format: "json" | "csv") {
    if (pending) return;
    setPending(format); setMessage("");
    try {
      const response = await fetch(`/api/account/export?format=${format}`, { cache: "no-store" });
      if (!response.ok) { const result = await response.json(); throw new Error(typeof result.error === "string" ? result.error : "Não foi possível exportar agora."); }
      const blob = await response.blob(), url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1] ?? `${PRODUCT_FILE_PREFIX}-dados.${format === "json" ? "json" : "zip"}`;
      document.body.append(link); link.click(); link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage("Arquivo preparado para download.");
    } catch (error) { setMessage(error instanceof TypeError ? "Confira sua conexão e tente exportar novamente." : error instanceof Error ? error.message : "Não foi possível exportar. Tente novamente."); }
    finally { setPending(null); }
  }
  return <><ActionGroup><ActionButton type="button" disabled={!!pending || !hydrated} onClick={() => download("json")}><Download size={16} aria-hidden="true" />{pending === "json" ? "Preparando…" : "Exportar JSON"}</ActionButton><ActionButton type="button" disabled={!!pending || !hydrated} onClick={() => download("csv")}><Download size={16} aria-hidden="true" />{pending === "csv" ? "Preparando…" : "Exportar CSV"}</ActionButton></ActionGroup>{message && <p className="muted" role="status">{message}</p>}</>;
}
