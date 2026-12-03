"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CheckSquare, Compass, House, Inbox, Settings2, Sprout } from "lucide-react";

const links = [
  { href: "/", label: "Início", icon: House },
  { href: "/daily", label: "Meu dia", icon: CalendarDays },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/tasks", label: "Tarefas", icon: CheckSquare },
  { href: "/habits", label: "Hábitos", icon: Sprout },
  { href: "/areas", label: "Áreas da vida", icon: Compass },
  { href: "/settings", label: "Configurações", icon: Settings2 },
];
export function Navigation() {
  const pathname = usePathname();
  return <nav aria-label="Navegação principal">{links.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}><Icon size={18} aria-hidden="true" />{label}</Link>)}</nav>;
}
