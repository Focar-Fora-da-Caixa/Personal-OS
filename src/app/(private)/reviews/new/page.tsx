import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { reviewTypeSchema, reviewTypeInfo, reviewTypes, reviewPeriod } from "@/features/reviews/domain";
import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import { redirect } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { civilDate } from "@/features/daily/domain";
import { readReviewPeriod, reviewMetrics } from "@/features/reviews/repository";
import { ReviewForm } from "@/features/reviews/components/forms";
import { ReviewSummary } from "@/features/reviews/components/views";

export default async function NewReviewPage({ searchParams }: { searchParams: Promise<{ date?: string; type?: string }> }) {
  const { db, userId, today, weekStartsOn } = await dailyContext();
  const query = await searchParams;
  const date = civilDate.safeParse(query.date).data ?? today, type = reviewTypeSchema.safeParse(query.type).data ?? "weekly";
  const week = await readReviewPeriod(db, userId, date, type, weekStartsOn);
  const navigation = reviewPeriod(type, date, weekStartsOn);
  if (week.review) redirect(`/reviews/${week.review.id}`);
  return <><PageHeader><div><h1>{type === "weekly" ? "Nova revisão" : reviewTypeInfo[type].title}</h1><p>{week.startsOn.split("-").reverse().join("/")}{type !== "daily" && ` a ${week.endsOn.split("-").reverse().join("/")}`}</p></div><ActionLink  href="/reviews">Todas as revisões</ActionLink></PageHeader><nav className="filter-tabs" aria-label="Tipo de revisão">{reviewTypes.map(key => <Link key={key} href={`/reviews/new?type=${key}&date=${date}`} aria-current={type === key ? "page" : undefined}>{reviewTypeInfo[key].label}</Link>)}</nav><nav className="day-navigation" aria-label="Período da revisão"><div className="day-links">{civilDate.safeParse(navigation.previous).success && <ActionLink indicator={false}  href={`/reviews/new?type=${type}&date=${navigation.previous}`}>Anterior</ActionLink>}<ActionLink indicator={false}  href={`/reviews/new?type=${type}`}>Atual</ActionLink>{civilDate.safeParse(navigation.next).success && <ActionLink indicator={false}  href={`/reviews/new?type=${type}&date=${navigation.next}`}>Próximo</ActionLink>}</div></nav><div className="review-workspace">{week.startsOn > today ? <Panel><div className="heading-with-help"><h2>O período ainda não começou.</h2><ContextHelp label="O período ainda não começou">A reflexão fica disponível no início do período.</ContextHelp></div>{type === "weekly" && <ActionLink  href={`/weekly?date=${week.startsOn}`}>Planejar esta semana</ActionLink>}</Panel> : <><ReviewSummary metrics={await reviewMetrics(db, userId, week.startsOn, week.endsOn, today)} frozen={false} type={type} /><Panel><h2>Sua reflexão</h2><ReviewForm key={`${type}:${week.startsOn}`} type={type} date={week.startsOn} endsOn={week.endsOn} today={today} /></Panel></>}</div></>;
}
