import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { civilDate } from "@/features/daily/domain";
import { readReviewWeek, reviewMetrics } from "@/features/reviews/repository";
import { ReviewForm } from "@/features/reviews/components/forms";
import { ReviewSummary } from "@/features/reviews/components/views";

export default async function NewReviewPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { db, userId, today, weekStartsOn } = await dailyContext();
  const date = civilDate.safeParse((await searchParams).date).data ?? today;
  const week = await readReviewWeek(db, userId, date, weekStartsOn);
  if (week.review) redirect(`/reviews/${week.review.id}`);
  return <><div className="page-heading"><div><h1>Nova revisão</h1><p>{week.startsOn.split("-").reverse().join("/")} a {week.endsOn.split("-").reverse().join("/")}</p></div><Link className="text-link" href="/reviews">Todas as revisões</Link></div><div className="review-workspace">{week.startsOn > today ? <section className="panel"><div className="heading-with-help"><h2>A semana ainda não começou.</h2><ContextHelp label="A semana ainda não começou">Você pode planejá-la agora e voltar para refletir quando ela começar.</ContextHelp></div><Link className="text-link" href={`/weekly?date=${week.startsOn}`}>Planejar esta semana</Link></section> : <><ReviewSummary metrics={await reviewMetrics(db, userId, week.startsOn, week.endsOn, today)} frozen={false} /><section className="panel"><h2>Sua reflexão</h2><ReviewForm date={week.startsOn} endsOn={week.endsOn} today={today} /></section></>}</div></>;
}
