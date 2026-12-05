import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { CategoryForm, ArchiveFinanceForm } from "@/features/finance/components/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinanceCategoriesPage() {
  const { db, userId } = await financeContext(), { categories } = await financeOptions(db, userId);
  return <><div className="page-heading"><div><p className="eyebrow">Organize por significado</p><h1>Categorias.</h1><p>Receitas e despesas têm categorias separadas. Arquivar preserva o histórico.</p></div></div><FinanceNav /><div className="finance-manage-grid"><section className="panel"><h2>Nova categoria</h2><CategoryForm id={randomUUID()} /></section><div className="stack">{categories.map(c => <section key={c.id} className="panel finance-managed-item"><div className="panel-heading"><h2>{c.name}</h2><span className="muted">{c.kind === "income" ? "Receita" : "Despesa"}{c.archivedAt ? " · Arquivada" : ""}</span></div>{!c.archivedAt && <details><summary>Editar categoria</summary><CategoryForm key={c.version} id={c.id} category={c} /></details>}<ArchiveFinanceForm item={c} kind="category" /><RemovalLink kind="category" id={c.id} /></section>)}</div></div><p className="record-management-link"><RemovalLink kind="category" /></p></>;
}
