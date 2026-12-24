import { redirect } from "next/navigation";
import { getUserSession } from "@/lib/auth/server";
import { connectInput } from "@/features/browser-extension/domain";
import { ConnectExtension } from "@/features/browser-extension/connect-form";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/ui/headings";
import { ActionLink } from "@/components/ui/action-link";
export const dynamic = "force-dynamic";
export const metadata = { title: "Conectar extensão", referrer: "no-referrer" as const };
export default async function ConnectPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const input = connectInput.safeParse(await searchParams);
  if (!input.success) return <main className="extension-connect"><Panel><h1>Reabra a conexão pela extensão</h1><ActionLink href="/">Ir ao Pepu</ActionLink></Panel></main>;
  const session = await getUserSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/extension/connect?${new URLSearchParams({ request: input.data.request, challenge: input.data.challenge, ...(input.data.scope ? { scope: input.data.scope } : {}) })}`)}`);
  return <main className="extension-connect"><PageHeader><h1>Seu Pepu na nova aba.</h1></PageHeader><Panel><h2>Conectar como {session.user.name}</h2><p className="muted">{session.user.email}</p><p>{input.data.scope === "shortcuts" ? "A extensão poderá mostrar seu perfil e guia e criar, editar e remover seus atalhos do Pepu." : "A extensão poderá mostrar seu perfil e as etapas do seu guia."} Seus favoritos continuam no Chrome.</p><ConnectExtension {...input.data} /><ActionLink href="/settings/extension">Gerenciar conexões</ActionLink></Panel></main>;
}
