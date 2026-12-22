import { EmptyState } from "@/components/ui/empty-state";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { Panel } from "@/components/ui/panel";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { ContextHelp } from "@/components/ui/context-help";
import { dailyContext } from "@/features/daily/context";
import { DriveConnectionForm, DrivePicker } from "@/features/drive/components/forms";
import { DriveShortcutCard } from "@/features/drive/components/shortcuts";
import { driveFilters } from "@/features/drive/domain";
import { listDrive, listDriveGroups } from "@/features/drive/repository";
import { sheetsConnection } from "@/features/sheets/connection";
import { readPickerConfig } from "@/features/sheets/config";
import { readConfig } from "@/lib/env";
import { RemovalLink } from "@/features/removal/link";
export const metadata: Metadata = { title: "Drive" };
export default async function DrivePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { db, userId } = await dailyContext(), raw = await searchParams;
  const parsed = driveFilters.safeParse(raw), filters = parsed.success ? parsed.data : driveFilters.parse({});
  const [rows, groups, connection] = await Promise.all([listDrive(db, userId, filters), listDriveGroups(db, userId), sheetsConnection.connectionStatus(db, userId)]);
  const active = connection.state === "active", available = !!readConfig().config && !!readPickerConfig();
  const link = (page: number) => "/drive?" + new URLSearchParams({ ...filters, page: String(page) });
  return <><PageHeader><h1>Drive</h1><DrivePicker disabled={!active || !available} /></PageHeader>
    {raw.notice === "connected" && <FormMessage tone="success" role="status">Arquivos Google conectados.</FormMessage>}{raw.notice === "denied" && <FormMessage tone="error" role="status">A conexão não foi autorizada.</FormMessage>}{raw.notice === "failed" && <FormMessage tone="error" role="status">Não foi possível conectar. Tente novamente.</FormMessage>}
    {!active ? <Panel className="drive-connection"><DriveConnectionForm active={false} available={available} /></Panel> : <details className="drive-connection"><summary>Conexão Google</summary><DriveConnectionForm active available={available} /></details>}
    <form action="/drive" className="skill-search drive-search"><Field>Buscar nos seus atalhos<Input name="q" type="search" maxLength={160} defaultValue={filters.q} /></Field><Field>Mostrar<Select name="view" defaultValue={filters.view}><option value="all">Todos</option><option value="favorites">Favoritos</option><option value="recent">Recentes no app</option></Select></Field><Field>Grupo<Select name="group" defaultValue={filters.group}><option value="">Todos</option>{groups.map(group => <option value={group.id} key={group.id}>{group.name}</option>)}</Select></Field><ActionButton type="submit">Buscar</ActionButton><ActionLink  href="/drive">Limpar</ActionLink><ContextHelp label="Seus arquivos no app">A pesquisa consulta os atalhos adicionados aqui. Para procurar outros arquivos e pastas no Google, use Adicionar do Google Drive. Recentes mostra os itens abertos pelo app, não todo o histórico do Google Drive.</ContextHelp></form>
    {!parsed.success && <FormMessage tone="error" role="alert">Confira os filtros.</FormMessage>}
    <div className="drive-grid">{rows.length ? rows.slice(0, 30).map(row => <DriveShortcutCard key={row.id} shortcut={row} />) : <EmptyState title={<>Nenhum atalho neste filtro.</>}></EmptyState>}</div>
    <nav className="day-links" aria-label="Páginas de arquivos">{filters.page > 1 && <ActionLink indicator={false}  href={link(filters.page - 1)}>Anterior</ActionLink>}{rows.length > 30 && <ActionLink indicator={false}  href={link(filters.page + 1)}>Próxima</ActionLink>}</nav>
    <Panel className="drive-groups"><PanelHeader><h2>Grupos</h2><ActionLink  href="/drive/groups/new">Novo grupo</ActionLink></PanelHeader>{groups.length > 0 && <ul className="linked-list">{groups.map(group => <li key={group.id}><ActionLink  href={"/drive/groups/" + group.id}>{group.name}</ActionLink></li>)}</ul>}</Panel><p className="record-management-link"><RemovalLink kind="drive-shortcut" /></p></>;
}
