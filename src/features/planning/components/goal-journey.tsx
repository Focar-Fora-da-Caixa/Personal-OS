import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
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

function journeyTone(j: GoalJourney) {
  if (j.label === "Revisar prazo" || j.label === "Retomar execução") return "danger";
  if (j.state === "consistent" || j.state === "completed") return "success";
  return "warning";
}

function PillarScore({ journey: j, compact = false }: { journey: GoalJourney; compact?: boolean }) {
  const count = pillars(j).filter(pillar => pillar.met).length;
  return <div className={`pillar-score${compact ? " is-compact" : ""}`}>
    <div className="score-ring" role="img" aria-label={`${count} de 4 pilares presentes`}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="score-track" cx="50" cy="50" r="43" /><circle className="score-fill" cx="50" cy="50" r="43" pathLength="100" strokeDasharray={`${count * 25} 100`} /></svg>
      <div><strong>{count}</strong><span>/ 4</span></div>
    </div>
    <div className="score-caption"><strong>Pilares presentes</strong></div>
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
  return <ContextHelp label="Percurso da meta">
    <span className="help-paragraph">Meta sem prazo = Fantasia.<br />Meta com prazo = Objetivo.<br />Meta com prazo e plano = Estratégia.<br />Meta com prazo, plano, estratégia e consistência = SUCESSO.</span>
    <span className="help-paragraph">Cada bloco acompanha um pilar: prazo definido, ações planejadas, execução e constância. Constância considera 80% de conclusão até a data planejada, nos últimos 28 dias encerrados, com execuções separadas por pelo menos 7 dias.</span>
    <span className="help-paragraph">Tarefas diretas e de projetos vinculados entram uma vez. Hábitos são acompanhados separadamente. O progresso e a conclusão da meta continuam sob seu controle.</span>
  </ContextHelp>;
}

export function GoalJourneyPanel({ journey: j }: { journey: GoalJourney }) {
  const rate = j.dueCount ? Math.round(j.onTimeCount / j.dueCount * 100) : null;
  return <Panel className="goal-journey" aria-label="Percurso da meta">
    <PanelHeader><div className="heading-with-help"><h2>Da intenção à realização</h2><Philosophy /></div><span className="outline-label status-tone" data-tone={journeyTone(j)}>{j.label}</span></PanelHeader>
    <div className="journey-overview"><PillarScore journey={j} /><PillarBlocks journey={j} /></div>
    <div className="journey-next"><div><span className="eyebrow">Próximo passo</span><p>{j.message}</p></div><ActionLink indicator={false}  variant="primary" href={j.href}>{j.action}<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></div>
    <div className="journey-evidence" id="goal-continuity">
      <div className="continuity-heading"><div><h3>Execução nos últimos 28 dias</h3><p>{j.onTimeCount} de {j.dueCount} ações concluídas até a data planejada</p></div><strong className="continuity-rate">{rate === null ? "—" : `${rate}%`}</strong></div>
      {rate !== null ? <progress value={j.onTimeCount} max={j.dueCount} aria-label="Ações concluídas até a data planejada" /> : <div className="continuity-empty">Ainda sem ações planejadas no período encerrado.</div>}
      <div className="continuity-meta"><span>{j.since.split("-").reverse().join("/")} a {j.until.split("-").reverse().join("/")}</span><span>{j.consistent ? "Ritmo consistente" : j.enoughHistory ? "Ritmo a ajustar" : "Histórico em construção"}</span></div>

    </div>
  </Panel>;
}

export function GoalJourneyDashboard({ journeys }: { journeys: GoalJourney[] }) {
  const active = journeys.filter(j => j.state !== "inactive" && j.state !== "completed");
  const order = ["review", "intention", "objective", "strategy", "consistent"];
  const visible = [...active].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || (a.goal.dueDate ?? "9999").localeCompare(b.goal.dueDate ?? "9999") || a.goal.id.localeCompare(b.goal.id)).slice(0, 3);
  return <Panel className="journey-dashboard" aria-label="Da intenção à realização">
    <PanelHeader><div className="heading-with-help"><h2>Da intenção à realização</h2><Philosophy /></div><ActionLink indicator={false}  href="/goals">Ver metas<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></PanelHeader>

    {visible.length ? <ul className="journey-rows">{visible.map(j => {
      const steps = pillars(j), count = steps.filter(step => step.met).length;
      return <li key={j.goal.id}>
        <div className="journey-row-title"><h3><Link href={`/goals/${j.goal.id}`}>{j.goal.title}</Link></h3><span className="status-tone" data-tone={journeyTone(j)}>{j.label}</span></div>
        <div className="journey-row-progress"><span className="journey-count" role="img" aria-label={`${count} de 4 pilares presentes`}>{count}<span>/4</span></span><ol className="journey-steps" aria-label="Pilares da meta">{steps.map(({ title, met, Icon, href }) => <li key={title} data-met={met}><Link href={href} aria-label={`${title}: ${met ? "presente" : "a construir"}`}><Icon size={16} aria-hidden="true" /><span>{title}</span>{met && <Check size={12} aria-hidden="true" />}</Link></li>)}</ol></div>
        <ActionLink indicator={false} className="journey-row-action" href={j.href}>{j.action}<ArrowUpRight size={16} aria-hidden="true" /></ActionLink>
      </li>;
    })}</ul> : <div className="journey-empty"><div className="empty-pillars" aria-hidden="true">{[CalendarDays, ListChecks, Footprints, TrendingUp].map((Icon, index) => <span key={index}><Icon size={22} /></span>)}</div><h3>Nenhuma meta em acompanhamento</h3><ActionLink indicator={false}  variant="primary" href="/goals">Criar uma meta<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></div>}
    {active.length > 3 && <p className="field-help">Mostrando 3 de {active.length} metas em acompanhamento.</p>}
  </Panel>;
}
