import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { ContextHelp } from "@/components/ui/context-help";
import { shiftDate } from "@/features/daily/domain";
type DailyReview = { id: string; state: "draft" | "completed" };
export function DailyReviewLink({ date, today, review }: { date: string; today: string; review?: DailyReview }) {
  const closed = review?.state === "completed", future = date > today;
  return <Panel className="daily-closure" aria-label="Encerramento do dia"><div className="heading-with-help"><h2>Encerramento do dia</h2><ContextHelp label="Encerramento do dia">Registre uma reflexão e um próximo passo. Ao encerrar, o resumo fica preservado no histórico. O planejamento continua editável; tarefas pendentes permanecem na data atual até você reagendá-las. Você pode reabrir o encerramento sem perder a versão anterior.</ContextHelp></div><div className="daily-closure-actions">{review && <span className="status-tone" data-tone={closed ? "success" : "warning"}>{closed ? "Dia encerrado" : "Rascunho"}</span>}{future ? <span className="muted">Disponível nesta data.</span> : <ActionLink variant={closed ? "secondary" : "primary"} href={review ? `/reviews/${review.id}` : `/reviews/new?type=daily&date=${date}`}>{closed ? "Ver encerramento" : review ? "Continuar encerramento" : "Encerrar dia"}</ActionLink>}{closed && <ActionLink indicator={false}  href={`/daily?date=${shiftDate(date, 1)}`}>Planejar próximo dia</ActionLink>}</div></Panel>;
}
