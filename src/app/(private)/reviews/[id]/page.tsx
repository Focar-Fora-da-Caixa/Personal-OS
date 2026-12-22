import { Panel } from "@/components/ui/panel";
import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { RelatedJournal } from "@/features/journal/components/related";
import { reviewTypeSchema, reviewTypeInfo } from "@/features/reviews/domain";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { shiftDate } from "@/features/daily/domain";
import { listReviewEvents, readReview, reviewMetrics } from "@/features/reviews/repository";
import { ReviewForm, ReopenReviewForm } from "@/features/reviews/components/forms";
import { ReviewAnswersView, ReviewHistory, ReviewSummary } from "@/features/reviews/components/views";

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId, today, timezone } = await dailyContext();
  const review = await readReview(db, userId, (await params).id);
  if (!review) notFound();
  const type = reviewTypeSchema.parse(review.type);
  const completed = review.state === "completed";
  const [metrics, events] = await Promise.all([completed ? Promise.resolve(review.metricsSnapshot!) : reviewMetrics(db, userId, review.startsOn, review.endsOn, today), listReviewEvents(db, userId, review.id)]);
  return <><PageHeader><div><p className="eyebrow">{completed ? "Concluída" : "Rascunho"}</p><h1>{reviewTypeInfo[type].title}</h1><p>{review.startsOn.split("-").reverse().join("/")}{type !== "daily" && ` a ${review.endsOn.split("-").reverse().join("/")}`}</p></div><ActionLink  href="/reviews">Todas as revisões</ActionLink></PageHeader><ActionGroup className="review-links">{type === "daily" ? <><ActionLink  href={`/daily?date=${review.startsOn}`}>Ver planejamento do dia</ActionLink><ActionLink  href={`/daily?date=${shiftDate(review.endsOn, 1)}`}>Planejar próximo dia</ActionLink></> : type === "weekly" ? <><ActionLink  href={`/weekly?date=${review.startsOn}`}>Ver planejamento desta semana</ActionLink><ActionLink  href={`/weekly?date=${shiftDate(review.endsOn, 1)}`}>Planejar a próxima semana</ActionLink></> : <ActionLink  href={`/reviews/new?type=${type}&date=${shiftDate(review.endsOn, 1)}`}>Próxima revisão</ActionLink>}</ActionGroup><div className="review-workspace"><ReviewSummary metrics={metrics} frozen={completed} type={type} /><Panel><h2>{completed ? "Reflexão concluída" : "Sua reflexão"}</h2>{completed ? <><ReviewAnswersView answers={review.answers} type={type} /><div className="review-reopen"><ContextHelp label="Como funciona">Reabra para fazer ajustes. A versão concluída continuará disponível no histórico.</ContextHelp><ReopenReviewForm id={review.id} version={review.version} type={type} /></div></> : <ReviewForm type={type} key={review.version} review={review} date={review.startsOn} endsOn={review.endsOn} today={today} />}</Panel><ReviewHistory events={events} timezone={timezone} type={type} /></div><RelatedJournal db={db} userId={userId} context={{ review: review.id }} /><p className="record-management-link"><RemovalLink kind="review" id={review.id} /></p></>;
}
