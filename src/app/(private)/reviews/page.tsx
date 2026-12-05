import { RemovalLink } from "@/features/removal/link";
import type { Metadata } from "next";
import Link from "next/link";
import { Search, ArrowUpRight } from "lucide-react";
import { dailyContext } from "@/features/daily/context";
import { shiftDate } from "@/features/daily/domain";
import { listReviews } from "@/features/reviews/repository";

export const metadata: Metadata = { title: "Revisões" };
export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ q?: string; state?: string }> }) {
  const { db, userId, today } = await dailyContext();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.slice(0, 160) : "", state = ["draft", "completed"].includes(params.state ?? "") ? params.state! : "all";
  const rows = await listReviews(db, userId, q, state);
  return <><div className="page-heading"><div><p className="eyebrow">Aprender com o caminho</p><h1>Suas revisões.</h1><p>Feche uma semana e escolha o que levar para a próxima.</p></div><Link className="button primary" href={`/reviews/new?date=${shiftDate(today, -7)}`}>Revisar semana anterior</Link></div><div className="form-actions review-links"><Link className="text-link" href="/reviews/new">Refletir nesta semana<ArrowUpRight size={15} aria-hidden="true" /></Link><Link className="text-link" href="/weekly">Abrir planejamento semanal</Link></div>
    <form action="/reviews" className="review-search"><label>Buscar nas revisões<input name="q" type="search" defaultValue={q} maxLength={160} placeholder="Uma palavra, aprendizado ou data…" /></label><label>Estado<select name="state" defaultValue={state}><option value="all">Todas</option><option value="draft">Rascunhos</option><option value="completed">Concluídas</option></select></label><button className="button quiet"><Search size={16} aria-hidden="true" />Buscar</button></form>
    <p className="field-help">A busca inclui respostas atuais e versões concluídas do histórico.</p><div className="review-list">{rows.length ? rows.slice(0, 50).map(review => <article className="panel review-list-card" key={review.id}><div><span className="outline-label">{review.state === "completed" ? "Concluída" : "Rascunho"}</span><h2>Semana de {review.startsOn.split("-").reverse().join("/")} a {review.endsOn.split("-").reverse().join("/")}</h2><p className="panel-copy">{review.state === "completed" ? "Reflexões e resumo preservados." : "Uma reflexão em construção."}</p></div><Link className="text-link" href={`/reviews/${review.id}`}>Abrir revisão<ArrowUpRight size={16} aria-hidden="true" /></Link></article>) : <section className="panel"><h2>{q || state !== "all" ? "Nenhuma revisão neste filtro." : "Sua primeira revisão começa com uma pausa."}</h2><p className="panel-copy">{q || state !== "all" ? "Experimente outra palavra ou consulte todos os estados." : "Escolha uma semana para registrar avanços, dificuldades e próximos passos."}</p></section>}</div>{rows.length > 50 && <p className="field-help">Mostrando as 50 revisões mais recentes deste filtro. Refine a busca para encontrar períodos anteriores.</p>}<p className="field-help">Esta entrega reúne revisões semanais. Revisões mensais, trimestrais e anuais serão acrescentadas depois.</p><p className="record-management-link"><RemovalLink kind="review" /></p></>;
}
