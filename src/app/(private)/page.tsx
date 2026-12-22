import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { DirectionBoard } from "@/features/identity/components/direction";
import { readFlow } from "@/features/day-flow/repository";
import { FlowSummary } from "@/features/day-flow/components/timeline";
import type { CSSProperties, ReactNode } from "react";
import { Suspense } from "react";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ArrowUpRight, CalendarDays, Compass, SlidersHorizontal } from "lucide-react";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { HomeDriveLinks } from "@/features/drive/components/shortcuts";
import { ProgressionSummary } from "@/features/progression/components/summary";
import { greeting } from "@/features/experience/domain";
import { Greeting } from "@/features/experience/components/greeting";
import { HomeAgenda } from "@/features/calendar/components/home-agenda";
import { ContextHelp } from "@/components/ui/context-help";
import { GoalJourneyDashboard } from "@/features/planning/components/goal-journey";
import { todayIn, shiftDate } from "@/features/daily/domain";
import { CaptureForm } from "@/features/daily/components/forms";
import { HabitsForDay, TaskList } from "@/features/daily/components/views";
import { normalizeHomeLayout, type HomeWidgetId } from "@/features/home/domain";
import { HomeFinance, HomeWeeklyFocus } from "@/features/home/components/summaries";
import { readHomeData } from "@/features/home/repository";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ view?: string; goal?: string }> }) {
  const { user } = await requireUserSession(), db = getDatabase();
  const [settings] = await db.select().from(preferences).where(eq(preferences.userId, user.id));
  const layout = normalizeHomeLayout(settings.homeLayout), today = todayIn(settings.timezone);
  const query = await searchParams, direction = query.view === "direction";
  const tabs = <nav className="home-perspectives" aria-label="Perspectiva do início"><Link href="/" aria-current={!direction ? "page" : undefined}>Meu dia</Link><Link href="/?view=direction" aria-current={direction ? "page" : undefined}>Minha direção</Link></nav>;
  if (direction) return <><PageHeader><h1>Minha direção</h1></PageHeader>{tabs}<DirectionBoard db={db} userId={user.id} today={today} goalId={query.goal} /></>;
  const { day: flow } = await readFlow(db, user.id, today);
  const data = await readHomeData(db, user.id, today, settings.timezone, layout, settings.weekStartsOn);
  const date = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: settings.timezone }).format(new Date());
  // Elements are rendered only when selected. In particular, hidden agenda
  // never mounts its async component or contacts an external provider.
  const blocks: Record<HomeWidgetId, ReactNode> = {
    finance: data.financial ? <HomeFinance value={data.financial} today={today} sheetAvailable={data.sheetAvailable} /> : null,
    weekly: data.weekly ? <HomeWeeklyFocus value={data.weekly} /> : null,
    progression: <section className="panel home-progression" aria-label="Evolução pessoal"><ProgressionSummary days={data.activeDays.length} compact /></section>,
    values: <section className="values-strip" aria-label="Seus cinco valores fundamentais">{data.values.map((value, position) => <article key={value.id}><span className="value-number">0{position + 1}</span><div className="heading-with-help"><h2>{value.name}</h2><ContextHelp label={value.name}>{value.definition}</ContextHelp></div></article>)}</section>,
    goals: <GoalJourneyDashboard journeys={data.journeys} />,
    agenda: <Suspense fallback={<section className="panel home-agenda-loading" aria-busy="true"><h2>Agenda de hoje</h2><p role="status">Carregando compromissos…</p></section>}><HomeAgenda userId={user.id} date={today} timezone={settings.timezone} /></Suspense>,
    files: data.files.length ? <HomeDriveLinks shortcuts={data.files} /> : null,
    capture: <CaptureForm />,
    tasks: <section className="panel daily-panel"><PanelHeader><h2>Seu dia</h2><CalendarDays size={18} aria-hidden="true" /></PanelHeader>{data.main && <div className="main-priority"><span className="eyebrow">Prioridade principal</span><p>{data.main.title}</p></div>}<TaskList tasks={data.tasks} today={today} empty="Nenhuma tarefa para hoje." /><ActionGroup><ActionLink indicator={false}  href="/daily">Abrir planejamento<ArrowUpRight size={16} aria-hidden="true" /></ActionLink><ActionLink  href={"/daily?date=" + shiftDate(today, 1)}>Planejar amanhã</ActionLink></ActionGroup></section>,
    habits: <section className="panel"><PanelHeader><h2>Hábitos de hoje</h2><ActionLink  href="/habits">Ver hábitos</ActionLink></PanelHeader><HabitsForDay habits={data.habits} date={today} today={today} /></section>,
    areas: <section className="panel"><PanelHeader><h2>Áreas da vida</h2><Compass size={18} aria-hidden="true" /></PanelHeader><ul className="areas-list">{data.areas.map(area => <li key={area.id}><Link href={`/areas/${area.id}`}>{area.name}</Link></li>)}</ul><ActionLink indicator={false}  href="/areas">Ver minhas áreas<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></section>,
    review: <section className="panel home-review"><h2>Revisão semanal</h2><ActionLink indicator={false}  href={"/reviews/new?date=" + shiftDate(today, -7)}>Revisar semana anterior<ArrowUpRight size={16} aria-hidden="true" /></ActionLink></section>,
  };
  const visible = layout.widgets.filter(widget => widget.visible && blocks[widget.id] !== null);
  return <>
    <PageHeader><div><Greeting nickname={settings.nickname} timezone={settings.timezone} initial={greeting(settings.nickname, settings.timezone)} /><p className="eyebrow">{date}</p></div><ActionLink className="home-customize" indicator={false} href="/settings/home"><SlidersHorizontal size={17} aria-hidden="true" /><span>Personalizar</span></ActionLink></PageHeader>
    {tabs}
    <div className="home-direction-link"><ActionLink  href="/?view=direction">Meu caminho: objetivo → identidade → rotina</ActionLink></div>
    {flow && flow.blocks.length > 0 && <FlowSummary day={flow} />}
    {visible.length ? <div className="home-widget-grid" data-columns={layout.columns} style={{ "--home-columns": layout.columns } as CSSProperties}>{visible.map(widget => <div className={"home-widget home-widget-" + widget.width} data-home-widget={widget.id} key={widget.id}>{blocks[widget.id]}</div>)}</div> : <section className="panel home-layout-empty"><h2>Sua Home está livre.</h2><ActionLink  href="/settings/home">Escolher blocos</ActionLink></section>}
  </>;
}
