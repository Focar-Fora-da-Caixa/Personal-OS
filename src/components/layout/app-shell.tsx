import Link from "next/link";
import { Compass, House, Settings2 } from "lucide-react";
import { Brand } from "./brand";
import { SignOutButton } from "@/features/auth/components/auth-buttons";

export function AppShell({ children, name, theme }: { children: React.ReactNode; name: string; theme: string }) {
  return <div className="app-shell" data-theme={theme}>
    <a className="skip-link" href="#main">Pular para o conteúdo</a>
    <aside className="sidebar"><Link href="/" className="brand-link" aria-label="Personal OS, início"><Brand /></Link>
      <nav aria-label="Navegação principal"><Link href="/"><House size={18} aria-hidden="true" />Início</Link><Link href="/areas"><Compass size={18} aria-hidden="true" />Áreas da vida</Link><Link href="/settings"><Settings2 size={18} aria-hidden="true" />Configurações</Link></nav>
      <div className="sidebar-next"><p>Próximas entregas</p><span>Planejamento diário</span><span>Tarefas e hábitos</span><span>Metas e projetos</span></div>
      <div className="sidebar-user"><span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><div><strong>{name}</strong><span>Espaço pessoal</span></div><SignOutButton /></div>
    </aside>
    <div className="workspace"><header className="workspace-header"><span>Personal OS</span><span className="private-label"><span className="status-dot" />Privado</span></header><main id="main" className="page-content">{children}</main></div>
  </div>;
}
