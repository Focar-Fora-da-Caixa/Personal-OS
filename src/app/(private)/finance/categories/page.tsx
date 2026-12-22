import { Panel } from "@/components/ui/panel";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { CategoryForm, ArchiveFinanceForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinanceCategoriesPage() {
  const { db, userId } = await financeContext(), { categories } = await financeOptions(db, userId);
  return <><PageHeader><div><h1>Categorias.</h1></div></PageHeader><FinanceNav /><div className="finance-manage-grid"><Panel><h2>Nova categoria</h2><CategoryForm id={randomUUID()} /></Panel><div className="stack">{categories.map(c => <Panel key={c.id} className="finance-managed-item"><PanelHeader><h2>{c.name}</h2><span className="muted">{c.kind === "income" ? "Receita" : "Despesa"}{c.archivedAt ? " · Arquivada" : ""}</span></PanelHeader>{!c.archivedAt && <details><summary>Editar categoria</summary><CategoryForm key={c.version} id={c.id} category={c} /></details>}<ArchiveFinanceForm item={c} kind="category" /><RemovalLink kind="category" id={c.id} /></Panel>)}</div></div><p className="record-management-link"><RemovalLink kind="category" /></p></>;
}
