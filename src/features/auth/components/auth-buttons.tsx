"use client";

import { createAuthClient } from "better-auth/react";
import { ArrowRight, LogOut } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

const authClient = createAuthClient();

export function SignInButton({ enabled }: { enabled: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    setPending(true); setError("");
    try {
      const result = await authClient.signIn.social({ provider: "google", callbackURL: "/", errorCallbackURL: "/login?error=access" });
      if (result.error) { setError("Não foi possível entrar. Confira a conta autorizada e tente novamente."); setPending(false); }
    } catch { setError("Não foi possível conectar. Tente novamente."); setPending(false); }
  }
  return <><button className="button primary sign-in" disabled={!enabled || pending} onClick={signIn}>{pending ? "Conectando…" : "Entrar com Google"}<ArrowRight size={18} aria-hidden="true" /></button>{error && <p className="form-error" role="alert">{error}</p>}</>;
}

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  async function signOut() {
    setPending(true);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error();
      router.replace("/login");
      router.refresh();
    } catch { setPending(false); setError(true); }
  }
  return <><button className="button quiet" onClick={signOut} disabled={pending}><LogOut size={16} aria-hidden="true" />{pending ? "Saindo…" : "Sair"}</button>{error && <span role="alert">Não foi possível sair. Tente novamente.</span>}</>;
}
