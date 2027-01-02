import type { Metadata } from "next";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { listAgentTokens, listAgentAudit } from "@/features/agents-api/auth";
import { PersonalTokenForm } from "@/features/agents-api/token-form";
import { revokePersonalToken } from "@/features/agents-api/actions";
import { Panel } from "@/components/ui/panel";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { ActionButton } from "@/components/ui/action-button";
import { Form } from "@/components/ui/form-controls";
import { ContextHelp } from "@/components/ui/context-help";
export const metadata: Metadata = { title: "Assistentes e API" };
export default async function AssistantsPage() {
  const { user } = await requireUserSession(), tokens = await listAgentTokens(getDatabase(), user.id), now = new Date();
  const audit = await listAgentAudit(getDatabase(), user.id);
  const format = (date: Date) => date.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  return <><PageHeader><h1>Assistentes e API</h1><ActionLink href="/settings">Configurações</ActionLink></PageHeader><div className="agents-settings"><Panel><PanelHeader><h2>Nova conexão</h2><ContextHelp label="Conectar sua IA">O token permite ao seu assistente usar somente os recursos da sua conta autorizados nesta tela. Ele não conecta outras pessoas, não dá acesso direto ao banco e não instala uma IA no Pepu. Revogar impede novas chamadas. Informações já compartilhadas podem continuar no provedor.</ContextHelp></PanelHeader><PersonalTokenForm key={user.id} accountId={user.id} /></Panel><Panel><PanelHeader><h2>Conexões</h2><NativeActionLink href="/api/v1/openapi.json" target="_blank" rel="noopener noreferrer">Contrato da API</NativeActionLink></PanelHeader>{tokens.length ? <ul className="agent-connections">{tokens.map(token => { const inactive = !!token.revokedAt || token.expiresAt <= now; return <li key={token.id}><div><strong>{token.name}</strong><p className="muted">{token.canWrite ? "Leitura e escrita" : "Somente leitura"} · final {token.hint}</p><small>{token.revokedAt ? "Revogado" : token.expiresAt <= now ? "Expirado" : `Válido até ${format(token.expiresAt)}`} · Criado {format(token.createdAt)}{token.lastUsedAt ? ` · Usado ${format(token.lastUsedAt)}` : " · Ainda não usado"}</small></div>{!inactive && <Form action={revokePersonalToken}><input type="hidden" name="account_id" value={user.id} /><input type="hidden" name="id" value={token.id} /><ActionButton type="submit" variant="danger" aria-label={`Revogar ${token.name}`}>Revogar</ActionButton></Form>}</li>; })}</ul> : <p className="muted">Nenhum assistente conectado.</p>}</Panel><Panel><PanelHeader><h2>Atividade recente</h2></PanelHeader>{audit.length ? <ul className="agent-connections">{audit.map(item => <li key={item.id}><div><strong>{item.connection}</strong><p>{item.operation}</p><small>{format(item.createdAt)}</small></div></li>)}</ul> : <p className="muted">Nenhuma alteração registrada.</p>}</Panel></div></>;
}
