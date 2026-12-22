import { Panel } from "@/components/ui/panel";
import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import type { Metadata } from "next";
import Link from "next/link";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { ensureUserWorkspace } from "@/features/settings/bootstrap";
import { readAreas } from "@/features/areas/repository";
import { AreaForm, AreaStateForm } from "@/features/areas/components/forms";

export const metadata: Metadata = { title: "Áreas da vida" };
export default async function AreasPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { user } = await requireUserSession();
  const db = getDatabase();
  await ensureUserWorkspace(db, user.id);
  const all = await readAreas(db, user.id);
  const active = all.filter(area => !area.archivedAt);
  const archived = all.filter(area => !!area.archivedAt);
  const showArchived = (await searchParams).filter === "archived";
  const items = showArchived ? archived : active;
  return <><PageHeader><div><h1>Áreas da vida</h1></div><ActionGroup><span className="outline-label">{active.length} ativas · {archived.length} arquivadas</span>{!showArchived && <ActionLink indicator={false}  variant="primary" href="#new-area">Nova área</ActionLink>}</ActionGroup></PageHeader>
    <nav className="filter-tabs" aria-label="Filtrar áreas"><Link href="/areas" aria-current={!showArchived ? "page" : undefined}>Ativas</Link><Link href="/areas?filter=archived" aria-current={showArchived ? "page" : undefined}>Arquivadas</Link></nav>
    <div className="area-grid area-management">{items.map((area, index) => <Panel as="article" id={"area-" + area.id} className="area-card" key={`${area.id}:${area.version}`} aria-label={`Área ${area.name}`}>
      <PanelHeader><span className="value-number">{String(index + 1).padStart(2, "0")}</span>{showArchived && <span className="outline-label">Arquivada</span>}</PanelHeader>
      <h2><Link href={`/areas/${area.id}`}>{area.name}</Link></h2><p className="area-description">{area.description || "Descreva o papel desta área na sua vida."}</p>
      <dl className="area-counts">{[["Metas", area.counts.goals], ["Projetos", area.counts.projects], ["Tarefas", area.counts.tasks], ["Hábitos", area.counts.habits]].map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
      {showArchived ? <AreaStateForm area={area} /> : <details className="area-editor"><summary>Editar e organizar</summary><AreaForm area={area} position={index + 1} total={active.length} /><div className="area-archive"><ContextHelp label="Como funciona">Arquivar retira a área das novas escolhas. Os registros e vínculos existentes são preservados. Você pode restaurá-la depois.</ContextHelp><AreaStateForm area={area} /></div></details>}
      <ActionGroup><ActionLink  href={`/areas/${area.id}`}>Abrir área</ActionLink>
      <ActionLink  href={`/journal?area=${area.id}`}>Registros do diário</ActionLink>
      <RemovalLink kind="area" id={area.id} /></ActionGroup>
    </Panel>)}</div>
    {showArchived && !items.length && <Panel><div className="heading-with-help"><h2>Nenhuma área arquivada.</h2><ContextHelp label="Nenhuma área arquivada">Quando arquivar uma área, você poderá restaurá-la aqui.</ContextHelp></div></Panel>}
    {!showArchived && <Panel className="area-new" id="new-area"><h2>Nova área</h2><AreaForm position={active.length + 1} total={active.length + 1} /></Panel>}
    <ContextHelp label="Como funciona">Os contadores incluem registros não arquivados, inclusive concluídos. Metas e tarefas canceladas ficam fora. Tarefas incluem vínculos diretos e pelos projetos não arquivados da área, sem duplicação dentro da mesma área. Os cinco valores fundamentais do Início são independentes das áreas.</ContextHelp>
  <p className="record-management-link"><RemovalLink kind="area" /></p></>;
}
