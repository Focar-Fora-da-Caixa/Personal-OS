"use client";
import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { FormMessage } from "@/components/ui/form-message";
import { approveExtension } from "./actions";
import { extensionId } from "./contracts";
export function ConnectExtension({ request, challenge, scope }: { request: string; challenge: string; scope?: "shortcuts" }) {
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  async function connect() {
    setPending(true); setError("");
    try {
      if (!globalThis.chrome?.runtime?.sendMessage) throw new Error();
      const result = await approveExtension({ request, challenge, ...(scope ? { scope } : {}) });
      if (!result.grant) { setError(result.error); return; }
      const reply: unknown = await chrome.runtime.sendMessage(extensionId, { type: "PEPU_CONNECT", ...result.grant });
      if (!reply || typeof reply !== "object" || !("ok" in reply) || reply.ok !== true) throw new Error();
      setDone(true);
    } catch { setError("Abra a extensão e escolha Conectar novamente. Confira se ela está ativada neste perfil do Chrome."); }
    finally { setPending(false); }
  }
  return done ? <FormMessage tone="success" role="status">Conectado. Você já pode voltar à nova aba.</FormMessage> : <><ActionButton variant="primary" onClick={connect} disabled={pending}>{pending ? "Conectando…" : "Conectar esta conta"}</ActionButton>{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}</>;
}
