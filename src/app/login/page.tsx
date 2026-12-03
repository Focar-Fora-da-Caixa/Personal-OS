import type { Metadata } from "next";
import { ArrowUpRight, CalendarDays, CircleCheck, LockKeyhole } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { SignInButton } from "@/features/auth/components/auth-buttons";
import { DEFAULT_VALUES } from "@/features/settings/defaults";
import { readConfig } from "@/lib/env";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const ready = Boolean(readConfig().config);
  const { error } = await searchParams;
  return <div className="login-page">
    <header className="login-header"><Brand /><span className="private-label"><LockKeyhole size={14} aria-hidden="true" />Espaço pessoal</span></header>
    <main className="login-main" id="main">
      <section className="login-story" aria-labelledby="intro-title">
        <p className="eyebrow">Planejamento com propósito</p>
        <h1 id="intro-title">Clareza para hoje.<br /><span>Direção para a vida.</span></h1>
        <p className="intro-copy">Organize o que precisa fazer, cuide dos seus hábitos e mantenha por perto o que dá sentido às suas escolhas.</p>
        <div className="story-features"><span><CalendarDays size={18} aria-hidden="true" />Planeje seu dia</span><span><CircleCheck size={18} aria-hidden="true" />Construa constância</span><span><ArrowUpRight size={18} aria-hidden="true" />Acompanhe sua evolução</span></div>
      </section>
      <section className="login-card" aria-labelledby="login-title">
        <span className="access-icon"><LockKeyhole size={24} aria-hidden="true" /></span>
        <h2 id="login-title">Seu espaço começa aqui.</h2>
        <p>Entre com sua conta Google autorizada para acessar o Personal OS.</p>
        <SignInButton enabled={ready} />
        {!ready && <div className="setup-notice" role="status"><strong>Acesso em preparação</strong><p>O login estará disponível após a configuração da conta autorizada.</p></div>}
        {error && <p className="form-error" role="alert">Não foi possível concluir o acesso. Use a conta autorizada ou tente novamente.</p>}
        <p className="login-privacy">Seus registros são privados. Conectar a agenda ou os arquivos será uma escolha separada.</p>
      </section>
    </main>
    <footer className="login-footer"><span>Seus princípios, sempre por perto.</span><div className="login-values">{DEFAULT_VALUES.map((value) => <span key={value.code}>{value.name}</span>)}</div></footer>
  </div>;
}
