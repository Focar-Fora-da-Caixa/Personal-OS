"use client";
import { removeLocalReminders } from "@/features/reminders/browser";
import { extensionReturnPath } from "@/features/browser-extension/domain";
import { FormMessage } from "@/components/ui/form-message";

import { ActionButton } from "@/components/ui/action-button";


import { createAuthClient } from "better-auth/react";
import { ArrowRight, LogOut } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

const authClient = createAuthClient();

export function SignInButton({ enabled, returnTo }: { enabled: boolean; returnTo?: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    setPending(true); setError("");
    try {
      const result = await authClient.signIn.social({ provider: "google", callbackURL: extensionReturnPath(returnTo), errorCallbackURL: "/login?error=access" });
      if (result.error) { setError("Não foi possível entrar. Tente novamente com sua conta Google."); setPending(false); }
    } catch { setError("Não foi possível conectar. Tente novamente."); setPending(false); }
  }
  return <><ActionButton variant="primary" type="submit" className="sign-in" disabled={!enabled || pending} onClick={signIn}>{pending ? "Conectando…" : "Entrar com Google"}<ArrowRight size={18} aria-hidden="true" /></ActionButton>{error && <FormMessage tone="error" role="alert">{error}</FormMessage>}</>;
}

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function signOut() {
    setPending(true);
    try {
      await removeLocalReminders().catch(() => {});
      const result = await authClient.signOut();
      if (result.error) throw new Error();
      router.replace("/login");
      router.refresh();
    } catch { setPending(false); setError(true); }
  }
  return <><ActionButton type="submit" onClick={signOut} disabled={pending}><LogOut size={16} aria-hidden="true" />{pending ? "Saindo…" : "Sair"}</ActionButton>{error && <span role="alert">Não foi possível sair. Tente novamente.</span>}</>;
}
