import Link from "next/link";
import { ArrowUpRight, CalendarDays, Check, CircleDashed, Footprints, ListChecks, TrendingUp } from "lucide-react";
import type { GoalJourney } from "../journey";

function pillars(j: GoalJourney) {
  return [
    { title: "Prazo", met: !!j.goal.dueDate, Icon: CalendarDays, detail: j.goal.dueDate ? j.goal.dueDate.split("-").reverse().join("/") : "Escolha uma data", href: `/goals/${j.goal.id}#goal-details` },
    { title: "Plano", met: j.hasPlan, Icon: ListChecks, detail: j.hasPlan ? "Ações vinculadas" : "Defina a próxima ação", href: `/goals/${j.goal.id}#goal-plan` },
    { title: "Ação", met: j.hasExecution, Icon: Footprints, detail: j.hasExecution ? "Execução iniciada" : "Conclua a primeira ação", href: `/goals/${j.goal.id}#goal-plan` },
    { title: "Constância", met: j.consistent, Icon: TrendingUp, detail: j.consistent ? "Ritmo consistente" : j.enoughHistory ? "Ajuste o ritmo" : "Histórico em construção", href: `/goals/${j.goal.id}#goal-continuity` },
  ];
}

function PillarScore({ journey: j, compact = false }: { journey: GoalJourney; compact?: boolean }) {
  const count = pillars(j).filter(pillar => pillar.met).length;
  return <div className={`pillar-score${compact ? " is-compact" : ""}`}>
    <div className="score-ring" role="img" aria-label={`${count} de 4 pilares presentes`}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="score-track" cx="50" cy="50" r="43" /><circle className="score-fill" cx="50" cy="50" r="43" pathLength="100" strokeDasharray={`${count * 25} 100`} /></svg>
      <div><strong>{count}</strong><span>/ 4</span></div>
    </div>
    <div className="score-caption"><strong>Pilares presentes</strong>{!compact && <p>Prazo, plano, ação e constância.<br />Cada bloco representa uma evidência.</p>}</div>
  </div>;
}

function PillarBlocks({ journey: j, compact = false }: { journey: GoalJourney; compact?: boolean }) {
  return <ol className={`pillar-blocks${compact ? " is-compact" : ""}`} aria-label="Pilares da meta">{pillars(j).map(({ title, met, Icon, detail, href }) => <li key={title} data-met={met}>
    <Link href={href} aria-label={`${title}: ${met ? "presente" : "a construir"}. ${detail}`}>
      <div className="pillar-symbol"><Icon size={20} aria-hidden="true" />{met ? <Check size={14} aria-hidden="true" /> : <CircleDashed size={14} aria-hidden="true" />}</div>
      <strong>{title}</strong>{!compact && <span>{detail}</span>}
    </Link>
  </li>)}</ol>;
}

function Philosophy() {
  return <details className="success-philosophy"><summary>A filosofia por trás do percurso</summary><div><h3>SUCESSO</h3><p>Meta sem prazo = Fantasia.<br />Meta com prazo = Objetivo.<br />Meta com prazo e plano = Estratégia.<br />Meta com prazo, plano, estratégia e consistência = SUCESSO.</p><p className="field-help">Os pilares mostram como você está construindo o caminho. O resultado é revisado por você.</p></div></details>;
}

export function GoalJourneyPanel({ journey: j }: { journey: GoalJourney }) {
  const rate = j.dueCount ? Math.round(j.onTimeCount / j.dueCount * 100) : null;
  return <section className="panel goal-journey" aria-label="Percurso da meta">
    <div className="panel-heading"><h2>Da intenção à realização</h2><span className="outline-label">{j.label}</span></div>
    <div className="journey-overview"><PillarScore journey={j} /><PillarBlocks journey={j} /></div>
    <div className="journey-next"><div><span className="eyebrow">Próximo passo</span><p>{j.message}</p></div><Link className="button primary" href={j.href}>{j.action}<ArrowUpRight size={16} aria-hidden="true" /></Link></div>
    <div className="journey-evidence" id="goal-continuity">
      <div className="continuity-heading"><div><h3>Execução nos últimos 28 dias</h3><p>{j.onTimeCount} de {j.dueCount} ações concluídas até a data planejada</p></div><strong className="continuity-rate">{rate === null ? "—" : `${rate}%`}</strong></div>
      {rate !== null ? <progress value={j.onTimeCount} max={j.dueCount} aria-label="Ações concluídas até a data planejada" /> : <div className="continuity-empty">Ainda sem ações planejadas no período encerrado.</div>}
      <div className="continuity-meta"><span>{j.since.split("-").reverse().join("/")} a {j.until.split("-").reverse().join("/")}</span><span>{j.consistent ? "Ritmo consistente" : j.enoughHistory ? "Ritmo a ajustar" : "Histórico em construção"}</span></div>
      <details className="journey-method"><summary>Como avaliamos os pilares</summary><p className="field-help">Cada um dos quatro pilares vale um bloco, independentemente dos demais. Prazo registra uma data; plano exige uma tarefa vinculada; ação exige uma conclusão; constância exige pelo menos duas datas separadas por 7 dias e 80% de conclusão até a data planejada, nos 28 dias encerrados. Hoje ainda não entra na conta. Um prazo vencido continua registrado, mas pede revisão no próximo passo. Ter quatro pilares não comprova o resultado da meta.</p><p className="field-help">Tarefas diretas e de projetos vinculados entram uma vez; tarefas canceladas, arquivadas e vínculos apenas com projetos pausados ou arquivados ficam fora. Hábitos ainda não entram neste indicador. Reagendar uma tarefa altera esta leitura; ela não é uma auditoria do histórico. A revisão do resultado continua nos detalhes da meta.</p></details>
    </div><Philosophy />
  </section>;
}

export function GoalJourneyDashboard({ journeys }: { journeys: GoalJourney[] }) {
  const active = journeys.filter(j => j.state !== "inactive" && j.state !== "completed");
  const order = ["review", "intention", "objective", "strategy", "consistent"];
  const visible = [...active].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || (a.goal.dueDate ?? "9999").localeCompare(b.goal.dueDate ?? "9999") || a.goal.id.localeCompare(b.goal.id)).slice(0, 3);
  return <section className="panel journey-dashboard" aria-label="Da intenção à realização">
    <div className="panel-heading"><h2>Da intenção à realização</h2><Link className="text-link" href="/goals">Ver metas<ArrowUpRight size={16} aria-hidden="true" /></Link></div>
    <p className="panel-copy">Veja o que sua meta já tem e qual é o próximo passo.</p>
    {visible.length ? <ul className="journey-cards">{visible.map(j => <li key={j.goal.id}>
      <span className="eyebrow">{j.label}</span><h3><Link href={`/goals/${j.goal.id}`}>{j.goal.title}</Link></h3>
      <PillarScore journey={j} compact /><PillarBlocks journey={j} compact />
      <p className="journey-card-message">{j.message}</p><Link className="text-link" href={j.href}>{j.action}<ArrowUpRight size={16} aria-hidden="true" /></Link>
    </li>)}</ul> : <div className="journey-empty"><div className="empty-pillars" aria-hidden="true">{[CalendarDays, ListChecks, Footprints, TrendingUp].map((Icon, index) => <span key={index}><Icon size={22} /></span>)}</div><h3>O primeiro passo é escolher uma meta.</h3><p>Depois, construa prazo, plano, ação e constância.</p><Link className="button primary" href="/goals">Criar uma meta<ArrowUpRight size={16} aria-hidden="true" /></Link></div>}
    {active.length > 3 && <p className="field-help">Mostrando 3 de {active.length} metas em acompanhamento.</p>}<Philosophy />
  </section>;
}
