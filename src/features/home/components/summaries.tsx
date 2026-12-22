import { Panel } from "@/components/ui/panel";
import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { Check, Circle, CalendarRange, Wallet } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { moneyText } from "@/features/finance/domain";
import type { financeSummary } from "@/features/finance/repository";
import type { readHomeData } from "../repository";

export function HomeFinance({ value, today, sheetAvailable }: { value: Awaited<ReturnType<typeof financeSummary>>; today: string; sheetAvailable: boolean }) {
  const month = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(today + "T12:00:00Z"));
  const hasActivity = [value.income, value.expense, value.plannedIncome, value.plannedExpense].some(amount => BigInt(amount) !== 0n);
  const hasPlanned = BigInt(value.plannedIncome) !== 0n || BigInt(value.plannedExpense) !== 0n;
  return <Panel className="home-finance" aria-label="Resumo financeiro"><PanelHeader><div className="heading-with-help"><h2>Resumo financeiro</h2><ContextHelp label="Resumo financeiro">Valores dos lançamentos do app no mês atual, conforme seu fuso. Recebido e pago usam a data de liquidação até hoje; o resultado é a diferença entre eles, não o saldo das contas. Transferências e lançamentos anulados não entram. A planilha Google tem dados próprios e é aberta pelo atalho separado.</ContextHelp></div><Wallet size={18} aria-hidden="true" /></PanelHeader><p className="home-summary-source">{month} · Lançamentos do app</p>
    {hasActivity ? <><dl className="home-finance-numbers"><div><dt>Recebido</dt><dd>{moneyText(value.income)}</dd></div><div><dt>Pago</dt><dd>{moneyText(value.expense)}</dd></div><div className="home-finance-net"><dt>Resultado</dt><dd>{moneyText(value.net)}</dd></div></dl>{hasPlanned && <p className="home-finance-planned"><span>A receber <strong>{moneyText(value.plannedIncome)}</strong></span><span>A pagar <strong>{moneyText(value.plannedExpense)}</strong></span></p>}</> : <p className="muted">Sem lançamentos do app neste mês.</p>}
    <ActionGroup><ActionLink  href={"/finance?month=" + today.slice(0, 7)}>Ver finanças</ActionLink>{sheetAvailable && <ActionLink  href="/finance/sheets/view" prefetch={false}>Ver planilha Google</ActionLink>}</ActionGroup>
  </Panel>;
}
export function HomeWeeklyFocus({ value }: { value: NonNullable<Awaited<ReturnType<typeof readHomeData>>["weekly"]> }) {
  const done = value.tasks.filter(task => task.status === "done").length;
  const notes = value.plan?.notes?.trim();
  const date = (value: string) => value.split("-").reverse().slice(0, 2).join("/");
  return <Panel className="home-weekly-focus" aria-label="Foco da semana"><PanelHeader><h2>Foco da semana</h2><CalendarRange size={18} aria-hidden="true" /></PanelHeader><p className="home-summary-source">{date(value.startsOn)} a {date(value.endsOn)}</p>
    {notes && <p className="home-weekly-notes">{notes}</p>}
    {value.tasks.length ? <><ul className="home-weekly-priorities">{value.tasks.map(task => <li key={task.id}><Link href={"/tasks/" + task.id}>{task.status === "done" ? <Check size={17} aria-label="Concluída" /> : <Circle size={15} aria-label="Pendente" />}<span className={task.status === "done" ? "home-weekly-done" : ""}>{task.title}</span></Link></li>)}</ul><p className="muted">{done} de {value.tasks.length} {value.tasks.length === 1 ? "prioridade concluída" : "prioridades concluídas"}.</p></> : !notes && <p className="muted">Defina o foco desta semana.</p>}
    <ActionLink  href={"/weekly?date=" + value.startsOn}>{notes || value.tasks.length ? "Abrir semana" : "Planejar semana"}</ActionLink>
  </Panel>;
}
