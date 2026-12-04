import Link from "next/link";
import { Navigation } from "./navigation";
import { Brand } from "./brand";
import { SignOutButton } from "@/features/auth/components/auth-buttons";

export function AppShell({ children, name, theme }: { children: React.ReactNode; name: string; theme: string }) {
  return <div className="app-shell" data-theme={theme}>
    <a className="skip-link" href="#main">Pular para o conteúdo</a>
    <aside className="sidebar"><Link href="/" className="brand-link" aria-label="Personal OS, início"><Brand /></Link>
      <Navigation />
      <div className="sidebar-next"><p>Próximas entregas</p><span>Arquivos e planilhas Google</span><span>Finanças, diário e habilidades</span></div>
      <div className="sidebar-user"><span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><div><strong>{name}</strong><span>Espaço pessoal</span></div><SignOutButton /></div>
    </aside>
    <div className="workspace"><header className="workspace-header"><span>Personal OS</span><span className="private-label"><span className="status-dot" />Privado</span></header><main id="main" className="page-content">{children}</main></div>
  </div>;
}
