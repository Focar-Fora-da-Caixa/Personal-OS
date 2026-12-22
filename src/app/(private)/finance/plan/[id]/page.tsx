import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { notFound } from "next/navigation";
import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { monthInput } from "@/features/finance/domain";
import { readPlan } from "@/features/finance/plan/repository";
import { PlanValueForm, NewPlanLineForm, RemoveEmptyLineForm } from "@/features/finance/plan/forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function PlanValuePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ month?: string }> }) {
  const { db, userId, today } = await dailyContext(), { id } = await params, month = monthInput.safeParse((await searchParams).month).data ?? today.slice(0, 7), data = await readPlan(db, userId);
  const line = data.lines.find(l => l.id === id); if (!line) notFound();
  const value = data.values.find(v => v.lineId === id && v.month === `${month}-01`);
  return <><Link className="back-link" href={`/finance/plan?from=${month}`}>Voltar ao planejamento</Link><PageHeader><div><p className="eyebrow">{month.slice(5)}/{month.slice(0, 4)}</p><h1>{line.name}</h1><p>{line.kind === "income" ? "Receita prevista" : "Despesa prevista"}{line.groupName ? ` · ${line.groupName}` : ""}</p></div></PageHeader><FinanceNav /><Panel className="plan-value-panel"><h2>Valor deste mês</h2><PlanValueForm lineId={id} month={month} value={value} /><details className="plan-manage"><summary>Editar nome e grupo</summary><ContextHelp label="Valor deste mês">Nome e grupo valem para todos os meses. Exporte um novo arquivo antes de editar e importar novamente.</ContextHelp><NewPlanLineForm key={id} id={id} line={line} /></details><div className="plan-manage"><RemoveEmptyLineForm id={id} /></div></Panel><p className="record-management-link"><RemovalLink kind="plan-line" id={id} /></p></>;
}
