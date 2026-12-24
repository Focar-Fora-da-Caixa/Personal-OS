import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PRODUCT_NAME } from "@/lib/product";
import type { Metadata } from "next";
import { ArrowUpRight, CalendarDays, CircleCheck, LockKeyhole } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { SignInButton } from "@/features/auth/components/auth-buttons";
import { readConfig } from "@/lib/env";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const ready = Boolean(readConfig().config);
  const { error, next } = await searchParams;
  return <div className="login-page">
    <header className="login-header"><Brand /><span className="private-label"><LockKeyhole size={14} aria-hidden="true" />Espaço pessoal</span></header>
    <main className="login-main" id="main">
      <section className="login-story" aria-labelledby="intro-title">
        <h1 id="intro-title">Seu dia, organizado.</h1>
        <div className="story-features"><span><CalendarDays size={18} aria-hidden="true" />Tarefas</span><span><CircleCheck size={18} aria-hidden="true" />Hábitos</span><span><ArrowUpRight size={18} aria-hidden="true" />Metas</span></div>
        <ActionLink indicator={false} className="login-introduction-link" href="/conheca">Conheça o Pepu OS<ArrowUpRight size={16} aria-hidden="true" /></ActionLink>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <span className="access-icon"><LockKeyhole size={24} aria-hidden="true" /></span>
        <p className="eyebrow">Beta gratuito · Conta individual</p>
        <h2 id="login-title">Entrar no {PRODUCT_NAME}</h2>
        <SignInButton enabled={ready} returnTo={next} />
        {!ready && <div className="setup-notice" role="status"><strong>Acesso em preparação</strong><p>O login estará disponível após a configuração do serviço.</p></div>}
        {error && <FormMessage tone="error" role="alert">Não foi possível concluir o acesso. Tente novamente com uma conta Google com email verificado.</FormMessage>}
        <ActionLink className="login-data-link" href="/privacy">Como cuidamos dos seus dados</ActionLink>
      </section>
    </main>

  </div>;
}
