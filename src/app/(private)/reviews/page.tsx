import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { reviewTypes, reviewTypeSchema, reviewTypeInfo, reviewPeriodLabel } from "@/features/reviews/domain";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import type { Metadata } from "next";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";
import { dailyContext } from "@/features/daily/context";
import { shiftDate } from "@/features/daily/domain";
import { listReviews } from "@/features/reviews/repository";

export const metadata: Metadata = { title: "Revisões" };
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ q?: string; state?: string; type?: string }> }) {
  const { db, userId, today } = await dailyContext();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 160) : "", state = ["draft", "completed"].includes(params.state ?? "") ? params.state! : "all";
  const type = reviewTypeSchema.safeParse(params.type).data;
  const rows = await listReviews(db, userId, q, state, type);
  return <><PageHeader><div><h1>Revisões</h1></div><ActionLink indicator={false}  variant="primary" href={`/reviews/new?type=${type ?? "weekly"}`}>{type === "daily" ? "Encerrar dia" : "Nova revisão"}</ActionLink></PageHeader><ActionGroup className="review-links"><ActionLink  href={`/reviews/new?date=${shiftDate(today, -7)}`}>Revisar semana anterior</ActionLink><ActionLink indicator={false}  href="/reviews/new">Refletir nesta semana<ArrowUpRight size={15} aria-hidden="true" /></ActionLink><ActionLink  href="/weekly">Abrir planejamento semanal</ActionLink></ActionGroup>
    <nav className="filter-tabs" aria-label="Filtrar por tipo"><Link href={`/reviews?q=${encodeURIComponent(q)}&state=${state}`} aria-current={!type ? "page" : undefined}>Todas</Link>{reviewTypes.map(key => <Link key={key} href={`/reviews?type=${key}&q=${encodeURIComponent(q)}&state=${state}`} aria-current={type === key ? "page" : undefined}>{reviewTypeInfo[key].label}</Link>)}</nav>
    <form action="/reviews" className="review-search"><Field>Buscar nas revisões<Input name="q" type="search" defaultValue={q} maxLength={160} placeholder="Uma palavra, aprendizado ou data…" /></Field><Field>Estado<Select name="state" defaultValue={state}><option value="all">Todas</option><option value="draft">Rascunhos</option><option value="completed">Concluídas</option></Select></Field><ActionButton type="submit"><Search size={16} aria-hidden="true" />Buscar</ActionButton><input type="hidden" name="type" value={type ?? "all"} /></form>
    <ContextHelp label="Como funciona">A busca inclui respostas atuais e versões concluídas do histórico.</ContextHelp><div className="review-list">{rows.length ? rows.slice(0, 50).map(review => <Panel as="article" className="review-list-card" key={review.id}><div><span className="outline-label">{reviewTypeInfo[reviewTypeSchema.parse(review.type)].label}</span><span className="outline-label">{review.state === "completed" ? "Concluída" : "Rascunho"}</span><h2>{reviewPeriodLabel(reviewTypeSchema.parse(review.type), review.startsOn, review.endsOn)}</h2></div><ActionLink indicator={false}  href={`/reviews/${review.id}`}>Abrir revisão<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></Panel>) : <EmptyState title={<>{q || state !== "all" ? "Nenhuma revisão neste filtro." : "Nenhuma revisão"}</>}><p className="panel-copy">{q || state !== "all" ? "Experimente outra palavra ou consulte todos os estados." : "Escolha um período para registrar sua reflexão."}</p></EmptyState>}</div>{rows.length > 50 && <p className="field-help">50 revisões mais recentes.</p>}<p className="record-management-link"><RemovalLink kind="review" /></p></>;
}
