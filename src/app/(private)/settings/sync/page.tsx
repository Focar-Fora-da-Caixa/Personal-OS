import type { Metadata } from "next";
import { ContextHelp } from "@/components/ui/context-help";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { Panel } from "@/components/ui/panel";
import { readConnections } from "@/features/sync/status";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";

export const metadata: Metadata = { title: "Sincronização" };

export default async function SyncPage() {
  const { user } = await requireUserSession();
  const connections = await readConnections(getDatabase(), user.id);
  return <>
    <PageHeader><h1>Sincronização</h1><ActionLink href="/settings">Configurações</ActionLink></PageHeader>
    <div className="stack sync-settings">
    <Panel>
      <PanelHeader><h2>Conexões</h2><ContextHelp label="Verificações">As agendas e a planilha continuam sendo consultadas diretamente nas fontes. A verificação periódica confere acesso e seleção de arquivos. O Drive atualiza metadados de até três atalhos por execução. A data abaixo é a última verificação, não o horário de alteração do conteúdo externo.</ContextHelp></PanelHeader>
      <ul className="connections-list">
        {connections.map(connection => <li key={connection.name}>
          <div><strong>{connection.name}</strong><p className="muted">{connection.state === "active" ? "Conectado" : connection.state === "needs_reauth" ? "Reconexão necessária" : "Não conectado"}</p>{connection.observation && <small className="muted" data-sync-status={connection.observation.status}>{connection.observation.status === "ok" ? "Última verificação OK" : "Atenção na última verificação"} · {connection.observation.checkedAt.toLocaleString("pt-BR", { timeZone: "UTC" })} UTC</small>}</div>
          <ActionLink href={connection.href}>{connection.state === "needs_reauth" ? "Reconectar" : connection.state === "active" ? "Gerenciar" : "Conectar"}</ActionLink>
        </li>)}
      </ul>
    </Panel>
    <Panel>
      <PanelHeader><h2>Tarefas recorrentes</h2><ActionLink href="/tasks/recurring">Gerenciar séries</ActionLink></PanelHeader>
    </Panel>
    </div>
  </>;
}
