"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CheckSquare, Compass, FolderOpen, House, Inbox, Settings2, Sprout, Target, CalendarRange, ClipboardCheck, Wallet, BookOpen, Award, GraduationCap, HardDrive, Search } from "lucide-react";

export const navigationLinks = [
  { href: "/", label: "Início", icon: House },
  { href: "/guide", label: "Meu guia", icon: Compass },
  { href: "/search", label: "Buscar", icon: Search },
  { href: "/daily", label: "Meu dia", icon: CalendarDays },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/weekly", label: "Minha semana", icon: CalendarRange },
  { href: "/calendar", label: "Agenda", icon: CalendarDays },
  { href: "/finance", label: "Finanças", icon: Wallet },
  { href: "/progress", label: "Minha evolução", icon: Award },
  { href: "/drive", label: "Drive", icon: HardDrive },
  { href: "/skills", label: "Habilidades", icon: GraduationCap },
  { href: "/journal", label: "Diário", icon: BookOpen },
  { href: "/reviews", label: "Revisões", icon: ClipboardCheck },
  { href: "/projects", label: "Projetos", icon: FolderOpen },
  { href: "/identity", label: "Identidade", icon: Compass },
  { href: "/goals", label: "Metas", icon: Target },
  { href: "/tasks", label: "Tarefas", icon: CheckSquare },
  { href: "/habits", label: "Hábitos", icon: Sprout },
  { href: "/areas", label: "Áreas da vida", icon: Compass },
  { href: "/settings", label: "Configurações", icon: Settings2 },
];
export function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return <nav aria-label="Navegação principal">{navigationLinks.map(({ href, label, icon: Icon }) => <Link key={href} href={href} onClick={event => { if (!event.defaultPrevented) onNavigate?.(); }} prefetch={(href === "/calendar" || href === "/finance") ? false : undefined} aria-current={(pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))) ? "page" : undefined}><Icon size={18} aria-hidden="true" />{label}</Link>)}</nav>;
}
