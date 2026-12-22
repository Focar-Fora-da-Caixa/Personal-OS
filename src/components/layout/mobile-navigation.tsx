"use client";
import { Dialog } from "@/components/ui/dialog";

import { ActionLink } from "@/components/ui/action-link";

import { PRODUCT_NAME } from "@/lib/product";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Menu, X, Search } from "lucide-react";
import { Brand } from "./brand";
import { Navigation, navigationLinks } from "./navigation";
import { SignOutButton } from "@/features/auth/components/auth-buttons";

export function MobileNavigation({ name, favorites }: { name: string; favorites: string[] }) {
  const dialog = useRef<HTMLDialogElement>(null), previousOverflow = useRef("");
  const pathname = usePathname();
  function close() { if (dialog.current?.open) dialog.current.close(); }
  function open() { previousOverflow.current = document.body.style.overflow; document.body.style.overflow = "hidden"; dialog.current?.showModal(); }
  useEffect(() => { if (dialog.current?.open) dialog.current.close(); }, [pathname]);
  useEffect(() => () => { if (dialog.current?.open) document.body.style.overflow = previousOverflow.current; }, []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 800px)");
    const resize = () => { if (!media.matches && dialog.current?.open) dialog.current.close(); };
    media.addEventListener("change", resize); return () => media.removeEventListener("change", resize);
  }, []);
  const quick = favorites;
  return <div className="mobile-navigation">
    <header className="mobile-topbar"><Link href="/" aria-label={`${PRODUCT_NAME}, início`}><Brand /></Link><div className="mobile-topbar-actions"><Link href="/search" className="mobile-menu-toggle" aria-label="Abrir pesquisa global" prefetch={false}><Search size={21} aria-hidden="true" /></Link><button type="button" className="mobile-menu-toggle" onClick={open} aria-label="Abrir menu" aria-haspopup="dialog"><Menu size={22} aria-hidden="true" /></button></div></header>
    <nav className="mobile-bottom-nav" aria-label="Navegação rápida" style={{ gridTemplateColumns: `repeat(${quick.length + 1}, minmax(0, 1fr))` }}>{quick.map(href => {
      const item = navigationLinks.find(link => link.href === href)!, Icon = item.icon;
      return <Link key={href} href={href} prefetch={false} aria-current={pathname === href || href !== "/" && pathname.startsWith(`${href}/`) ? "page" : undefined}><Icon size={20} aria-hidden="true" /><span>{item.label}</span></Link>;
    })}<button className="mobile-more-toggle" type="button" onClick={open} aria-label="Mais opções"><Menu size={20} aria-hidden="true" /><span>Mais</span></button></nav>
    <Dialog variant="drawer" ref={dialog} className="mobile-menu-dialog" aria-labelledby="mobile-menu-title" onClose={() => { document.body.style.overflow = previousOverflow.current; }}>
      <div className="mobile-menu-heading"><h2 id="mobile-menu-title">Menu</h2><button type="button" className="mobile-menu-toggle" onClick={close} aria-label="Fechar menu"><X size={22} aria-hidden="true" /></button></div>
      <Navigation onNavigate={close} /><ActionLink href="/settings#mobile-shortcuts" className="mobile-personalize" onClick={close}>Personalizar atalhos</ActionLink><div className="mobile-menu-account"><strong>{name}</strong><SignOutButton /></div>
    </Dialog>
  </div>;
}
