import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Plus, Search } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { dailyContext } from "@/features/daily/context";
import { journalFilters, journalKinds, journalLabels, journalTitle } from "@/features/journal/domain";
import { journalOptions, listJournal } from "@/features/journal/repository";
export const metadata: Metadata = { title: "Diário" };
export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { db, userId } = await dailyContext(), params = await searchParams;
  const raw = Object.fromEntries(Object.entries(params).filter(([, value]) => typeof value === "string"));
  if (raw.kind === "all") delete raw.kind;
  const parsed = journalFilters.safeParse(raw), filters = parsed.success ? parsed.data : journalFilters.parse({});
  const [rows, options] = await Promise.all([listJournal(db, userId, filters), journalOptions(db, userId)]);
  const pageLink = (page: number) => { const query = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]))); query.set("page", String(page)); return `/journal?${query}`; };
  return <><PageHeader><div><h1>Diário</h1></div><ActionLink indicator={false}  variant="primary" href="/journal/new"><Plus size={17} aria-hidden="true" />Novo registro</ActionLink></PageHeader>
    {!parsed.success && <FormMessage tone="error" role="alert">Confira os filtros e as datas.</FormMessage>}
    <form action="/journal" className="journal-search"><Field>Buscar no diário<Input name="q" type="search" defaultValue={filters.q} maxLength={160} /></Field><Field>Tipo<Select name="kind" aria-label="Filtrar tipo" defaultValue={filters.kind ?? "all"}><option value="all">Todos</option>{journalKinds.map(kind => <option key={kind} value={kind}>{journalLabels[kind]}</option>)}</Select></Field><Field>Estado<Select name="state" aria-label="Estado dos registros" defaultValue={filters.state}><option value="active">Ativos</option><option value="archived">Arquivados</option><option value="all">Todos</option></Select></Field><Field>De<Input type="date" name="from" defaultValue={filters.from} /></Field><Field>Até<Input type="date" name="to" defaultValue={filters.to} /></Field><Field>Área<Select name="area" aria-label="Filtrar área" defaultValue={filters.area ?? ""}><option value="">Todas</option>{options.areas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}</Select></Field>{(["goal", "project", "review"] as const).map(key => <input key={key} type="hidden" name={key} value={filters[key] ?? ""} />)}<ActionButton type="submit"><Search size={16} aria-hidden="true" />Buscar</ActionButton><ActionLink  href="/journal">Limpar filtros</ActionLink><ContextHelp label="Busca no diário">A pesquisa consulta título e texto dos seus registros. Os resultados mostram apenas título, tipo e data.</ContextHelp></form>
    <div className="journal-list">{rows.length ? rows.slice(0, 30).map(entry => <Panel as="article" className="journal-list-card" key={entry.id}><div><span className="outline-label">{journalLabels[entry.kind]}</span>{entry.archivedAt && <span className="outline-label">Arquivado</span>}<h2><Link href={`/journal/${entry.id}`}>{journalTitle(entry)}</Link></h2><time dateTime={entry.date}>{entry.date.split("-").reverse().join("/")}</time></div><ActionLink  href={`/journal/${entry.id}`}>Abrir registro</ActionLink></Panel>) : <EmptyState title={<>{filters.q || filters.kind || filters.from || filters.to || filters.area || filters.goal || filters.project || filters.review || filters.state !== "active" ? "Nenhum registro neste filtro." : "Seu diário começa aqui."}</>} icon={BookOpen} className="journal-empty"><ActionLink  href="/journal/new">Escrever um registro</ActionLink></EmptyState>}</div>
    <nav className="day-links journal-pagination" aria-label="Páginas do diário">{filters.page > 1 && <ActionLink indicator={false}  href={pageLink(filters.page - 1)}>Anterior</ActionLink>}{rows.length > 30 && <ActionLink indicator={false}  href={pageLink(filters.page + 1)}>Próxima</ActionLink>}</nav><p className="record-management-link"><RemovalLink kind="journal" /></p></>;
}
