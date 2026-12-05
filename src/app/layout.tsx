import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Personal OS", template: "%s · Personal OS" },
  description: "Seu espaço pessoal para planejar, executar e acompanhar o que importa.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: false, title: "Personal OS" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
