"use client";

import { useEffect, useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

const currentBuild = process.env.NEXT_PUBLIC_PEPU_BUILD;
const checkInterval = 60_000;

export function UpdateNotice() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (!currentBuild || available) return;
    const controller = new AbortController();
    let checking = false;
    async function check() {
      if (checking || document.visibilityState !== "visible" || !navigator.onLine) return;
      checking = true;
      try {
        const response = await fetch("/api/version", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const { version } = await response.json();
        if (typeof version === "string" && version && version !== currentBuild) setAvailable(true);
      } catch {
        // Temporary network failures are retried when the app becomes active.
      } finally {
        checking = false;
      }
    }
    void check();
    const timer = window.setInterval(check, checkInterval);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [available]);

  if (!available) return null;
  return <Panel as="aside" density="compact" className="app-update-notice">
    <span role="status">Atualização disponível</span>
    <ActionButton variant="primary" onClick={() => window.location.reload()}>Atualizar</ActionButton>
  </Panel>;
}
