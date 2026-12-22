import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import Link from "next/link";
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
    {raw.notice === "connected" && <p role="status" className="form-success">Arquivos Google conectados.</p>}{raw.notice === "denied" && <p role="status" className="form-error">A conexão não foi autorizada.</p>}{raw.notice === "failed" && <p role="status" className="form-error">Não foi possível conectar. Tente novamente.</p>}
    {!active ? <section className="panel drive-connection"><DriveConnectionForm active={false} available={available} /></section> : <details className="drive-connection"><summary>Conexão Google</summary><DriveConnectionForm active available={available} /></details>}
    <form action="/drive" className="skill-search drive-search"><label>Buscar nos seus atalhos<input name="q" type="search" maxLength={160} defaultValue={filters.q} /></label><label>Mostrar<select name="view" defaultValue={filters.view}><option value="all">Todos</option><option value="favorites">Favoritos</option><option value="recent">Recentes no app</option></select></label><label>Grupo<select name="group" defaultValue={filters.group}><option value="">Todos</option>{groups.map(group => <option value={group.id} key={group.id}>{group.name}</option>)}</select></label><button className="button quiet">Buscar</button><Link className="text-link" href="/drive">Limpar</Link><ContextHelp label="Seus arquivos no app">A pesquisa consulta os atalhos adicionados aqui. Para procurar outros arquivos e pastas no Google, use Adicionar do Google Drive. Recentes mostra os itens abertos pelo app, não todo o histórico do Google Drive.</ContextHelp></form>
    {!parsed.success && <p role="alert" className="form-error">Confira os filtros.</p>}
    <div className="drive-grid">{rows.length ? rows.slice(0, 30).map(row => <DriveShortcutCard key={row.id} shortcut={row} />) : <section className="panel"><h2>Nenhum atalho neste filtro.</h2></section>}</div>
    <nav className="day-links" aria-label="Páginas de arquivos">{filters.page > 1 && <Link className="button quiet" href={link(filters.page - 1)}>Anterior</Link>}{rows.length > 30 && <Link className="button quiet" href={link(filters.page + 1)}>Próxima</Link>}</nav>
    <section className="panel drive-groups"><PanelHeader><h2>Grupos</h2><ActionLink  href="/drive/groups/new">Novo grupo</ActionLink></PanelHeader>{groups.length > 0 && <ul className="linked-list">{groups.map(group => <li key={group.id}><Link className="text-link" href={"/drive/groups/" + group.id}>{group.name}</Link></li>)}</ul>}</section><p className="record-management-link"><RemovalLink kind="drive-shortcut" /></p></>;
}
