"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";

// Anchor activation respects the existing unsaved-draft navigation guard.
export function SearchTrigger() {
  const link = useRef<HTMLAnchorElement>(null), pathname = usePathname();
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.altKey || event.shiftKey || (!event.metaKey && !event.ctrlKey) || event.key.toLowerCase() !== "k" || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      if (pathname === "/search") {
        const input = document.getElementById("global-search-query") as HTMLInputElement | null;
        input?.focus(); input?.select();
      } else link.current?.click();
    }
    window.addEventListener("keydown", keydown); return () => window.removeEventListener("keydown", keydown);
  }, [pathname]);
  return <Link ref={link} href="/search" className="header-search" aria-label="Abrir pesquisa global" prefetch={false}><Search size={17} aria-hidden="true" /><span>Buscar</span><kbd aria-hidden="true">⌘ K</kbd></Link>;
}
