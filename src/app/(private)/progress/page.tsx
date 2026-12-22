import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ConsistencyCard } from "@/features/consistency/components/card";
import type { Metadata } from "next";
import { Award, Check, LockKeyhole, Sprout } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { dailyContext } from "@/features/daily/context";
import { readConsistency } from "@/features/consistency/repository";
import { progression, XP_PER_ACTIVE_DAY } from "@/features/progression/domain";
import { ProgressionSummary } from "@/features/progression/components/summary";
export const metadata: Metadata = { title: "Minha evolução" };
export default async function ProgressPage() {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext(), consistency = await readConsistency(db, userId, today, timezone, weekStartsOn), value = progression(consistency.totalActive);
  return <><PageHeader><h1>Minha evolução</h1><ActionLink  href="/">Voltar ao início</ActionLink></PageHeader><Panel className="progression-overview"><div className="heading-with-help"><h2>Sua jornada</h2><ContextHelp label="Níveis e XP">Cada dia com um hábito registrado, uma tarefa planejada concluída ou uma sessão de estudo realizada vale {XP_PER_ACTIVE_DAY} XP, uma única vez. O progresso usa seu histórico real, incluindo dias anteriores a esta tela. Pausas não descontam XP. Desmarcar, reabrir ou excluir a execução recalcula o histórico. Os níveis são marcos pessoais, sem comparação com outras contas ou recompensa financeira.</ContextHelp></div><ProgressionSummary days={value.days} linked={false} /><div className="progression-facts"><p><strong>{value.days}</strong><span>dias ativos acumulados</span></p><p><strong>{consistency.recent}</strong><span>nos últimos 28 dias encerrados</span></p></div></Panel>
    <ConsistencyCard value={consistency} />
    <Panel className="progression-roadmap"><PanelHeader><h2>Patentes pessoais</h2><Sprout size={20} aria-hidden="true" /></PanelHeader><ol>{value.ranks.map(rank => <li key={rank.level} data-reached={rank.reached} aria-current={rank.current ? "step" : undefined}><span className="rank-symbol" aria-hidden="true">{rank.reached ? <Award size={24} /> : <LockKeyhole size={20} />}</span><div><span className="muted">Nível {rank.level} · {rank.days} dias ativos</span><h3>{rank.title}</h3></div>{rank.current ? <span className="outline-label">Atual</span> : rank.reached ? <Check size={18} aria-label="Alcançado" /> : null}</li>)}</ol></Panel>
  </>;
}
