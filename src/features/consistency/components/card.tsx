import { XP_PER_ACTIVE_DAY } from "@/features/progression/domain";
import { ProgressionSummary } from "@/features/progression/components/summary";
import Link from "next/link";
import { Check, Sprout, Trophy } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { dayLabel } from "@/features/daily/domain";
import type { Consistency } from "../domain";

export function ConsistencyCard({ value }: { value: Consistency }) {
  return <section className="panel consistency-card" aria-label="Constância">
    <div className="panel-heading"><div className="heading-with-help"><h2>Constância</h2><ContextHelp label="Constância"><span className="help-paragraph">Um dia ativo tem um hábito registrado com quantidade maior que zero ou uma tarefa planejada concluída. Vários registros no mesmo dia contam uma vez. Atividade não significa que todas as metas do dia foram cumpridas.</span><span className="help-paragraph">A taxa considera metas de hábitos dos últimos 28 dias encerrados, com pelo menos uma semana de histórico. Metas semanais e mensais entram ao encerrar o período. Pausas ficam neutras; períodos semanais ou mensais com pausa não entram na taxa. Dias futuros e o dia atual não são cobrados.</span><span className="help-paragraph">Cada dia ativo vale {XP_PER_ACTIVE_DAY} XP na evolução pessoal. Acompanhe seus níveis em Minha evolução.</span><span className="help-paragraph">As conquistas somam dias ativos, sem exigir uma sequência. Arquivar preserva atividade; desmarcar, reabrir ou remover registros recalcula o resultado. O fuso atual define a data das conclusões de tarefas.</span></ContextHelp></div><Sprout size={20} aria-hidden="true" /></div>
    <ProgressionSummary days={value.totalActive} />
    <div className="consistency-heading"><p><strong>{value.weekActive}</strong> {value.weekActive === 1 ? "dia ativo" : "dias ativos"}<span>nesta semana</span></p><div className="consistency-rate"><strong>{value.rate === null ? "—" : `${value.rate}%`}</strong><span>{value.rate === null ? "Histórico em construção" : "Hábitos cumpridos"}</span></div></div>
    <ol className="consistency-week" aria-label="Atividade da semana">{value.days.map(day => {
      const label = day.future ? "Ainda não começou" : day.active ? "Dia ativo" : day.today ? "Em andamento" : day.planned ? "Sem atividade registrada" : "Sem meta diária";
      const content = <><span>{new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day.date}T12:00:00Z`)).replace(".", "")}</span><span className="consistency-day-symbol">{day.active ? <Check size={20} aria-hidden="true" /> : Number(day.date.slice(-2))}</span></>;
      return <li key={day.date} data-active={day.active} data-neutral={!day.planned && !day.active} data-today={day.today} data-future={day.future}>{day.future ? <span className="consistency-day" aria-label={`${dayLabel(day.date)}: ${label}`}>{content}</span> : <Link className="consistency-day" href={`/daily?date=${day.date}`} aria-label={`${dayLabel(day.date)}: ${label}`} aria-current={day.today ? "date" : undefined}>{content}</Link>}</li>;
    })}</ol>
    <div className="consistency-details"><span>{value.recent} {value.recent === 1 ? "dia ativo" : "dias ativos"} nos últimos 28 dias encerrados</span>{value.expected > 0 && <span>{value.completed} de {value.expected} metas de hábitos cumpridas</span>}</div>
    <ul className="consistency-milestones" aria-label="Conquistas de dias ativos">{value.milestones.map(milestone => <li key={milestone.target} data-reached={milestone.reached}><Trophy size={16} aria-hidden="true" /><span>{milestone.target} dias<span className="sr-only">{milestone.reached ? ": conquistado" : ": a alcançar"}</span></span></li>)}</ul>
    {value.totalActive === 0 && <p className="consistency-empty">Seu primeiro registro começa aqui.</p>}
  </section>;
}
