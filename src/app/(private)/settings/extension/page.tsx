import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { listExtensionSessions } from "@/features/browser-extension/repository";
import { revokeExtension } from "@/features/browser-extension/actions";
import { PageHeader } from "@/components/ui/headings";
import { Panel } from "@/components/ui/panel";
import { Form } from "@/components/ui/form-controls";
import { ActionButton } from "@/components/ui/action-button";
import { ActionLink } from "@/components/ui/action-link";
export const metadata = { title: "Extensão do Chrome" };
export default async function ExtensionSettings() {
  const { user } = await requireUserSession(), sessions = await listExtensionSessions(getDatabase(), user.id);
  const format = (date: Date) => date.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  return <><PageHeader><h1>Extensão do Chrome</h1><ActionLink href="/settings">Configurações</ActionLink></PageHeader><Panel><h2>Conexões ativas</h2>{sessions.length ? <ul className="extension-devices">{sessions.map((session, index) => <li key={session.id}><div><strong>Chrome · conexão {index + 1}</strong><p className="muted">Conectado em {format(session.createdAt)} · Último uso {format(session.lastSeenAt)}</p></div><Form action={revokeExtension}><input type="hidden" name="id" value={session.id} /><ActionButton type="submit" variant="danger">Desconectar</ActionButton></Form></li>)}</ul> : <p className="muted">Nenhum Chrome conectado.</p>}</Panel></>;
}
