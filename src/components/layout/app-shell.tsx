import { PRODUCT_NAME } from "@/lib/product";
import { SearchTrigger } from "@/features/search/components/trigger";
import Link from "next/link";
import { Navigation } from "./navigation";
import { Brand } from "./brand";
import { SignOutButton } from "@/features/auth/components/auth-buttons";
import { MobileNavigation } from "./mobile-navigation";

export function AppShell({ children, name, theme, favorites }: { children: React.ReactNode; name: string; theme: string; favorites: string[] }) {
  return <div className="app-shell" data-theme={theme}>
    <a className="skip-link" href="#main">Pular para o conteúdo</a>
    <MobileNavigation name={name} favorites={favorites} />
    <aside className="sidebar"><Link href="/" className="brand-link" aria-label={`${PRODUCT_NAME}, início`}><Brand /></Link>
      <Navigation />

      <div className="sidebar-user"><span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span><div><strong>{name}</strong><span>Beta gratuito</span></div><SignOutButton /></div>
    </aside>
    <div className="workspace"><header className="workspace-header"><SearchTrigger /><span className="private-label"><span className="status-dot" />Privado</span></header><main id="main" className="page-content">{children}</main></div>
  </div>;
}
