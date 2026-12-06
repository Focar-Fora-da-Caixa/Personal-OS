import { HomeDrive } from "@/features/drive/components/shortcuts";
import { readActiveDays } from "@/features/consistency/repository";
import { ProgressionSummary } from "@/features/progression/components/summary";
import { greeting } from "@/features/experience/domain";
import { Greeting } from "@/features/experience/components/greeting";
import { Suspense } from "react";
import { HomeAgenda } from "@/features/calendar/components/home-agenda";
import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import { readGoalJourneys } from "@/features/planning/repository";
import { GoalJourneyDashboard } from "@/features/planning/components/goal-journey";
import { asc, eq } from "drizzle-orm";
import { ArrowUpRight, CalendarDays, Compass } from "lucide-react";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { personalValues, preferences } from "@/lib/db/schema";
import { listUserAreas } from "@/features/settings/repository";

import { todayIn, shiftDate } from "@/features/daily/domain";
import { listTasks, listHabitDays, readPlan } from "@/features/daily/repository";
import { CaptureForm } from "@/features/daily/components/forms";
import { HabitsForDay, TaskList } from "@/features/daily/components/views";

export default async function HomePage() {
  const { user } = await requireUserSession();
  const db = getDatabase();
  const [values, lifeAreas, [settings]] = await Promise.all([
    db.select().from(personalValues).where(eq(personalValues.userId, user.id)).orderBy(asc(personalValues.sortOrder)),
    listUserAreas(db, user.id),
    db.select().from(preferences).where(eq(preferences.userId, user.id)),
  ]);
  const date = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: settings.timezone }).format(new Date());
  const today = todayIn(settings.timezone);
  const [allTasks, habitDays, { priorities }, activeDays] = await Promise.all([listTasks(db, user.id), listHabitDays(db, user.id, today), readPlan(db, user.id, today), readActiveDays(db, user.id, today, settings.timezone)]);
  const journeys = await readGoalJourneys(db, user.id, allTasks, today, settings.timezone);
  const tasks = allTasks.filter(task => task.scheduledDate === today && task.status !== "canceled");
  const main = tasks.find(task => task.id === priorities.find(priority => priority.slot === 0)?.taskId);
  return <>
    <div className="page-heading"><div><Greeting nickname={settings.nickname} timezone={settings.timezone} initial={greeting(settings.nickname, settings.timezone)} /><p className="eyebrow">{date}</p><h1>Hoje</h1></div><span className="outline-label">Início</span></div>
    <section className="panel home-progression" aria-label="Evolução pessoal"><ProgressionSummary days={activeDays.length} compact /></section>
    <section className="values-strip" aria-label="Seus cinco valores fundamentais">{values.map((value, position) => <article key={value.id}><span className="value-number">0{position + 1}</span><div className="heading-with-help"><div className="heading-with-help"><h2>{value.name}</h2><ContextHelp label={value.name}>{value.definition}</ContextHelp></div></div></article>)}</section>
    <GoalJourneyDashboard journeys={journeys} />
    <Suspense fallback={<section className="panel home-agenda-loading" aria-busy="true"><h2>Agenda de hoje</h2><p role="status">Carregando compromissos…</p></section>}><HomeAgenda userId={user.id} date={today} timezone={settings.timezone} /></Suspense>
    <HomeDrive db={db} userId={user.id} />
    <CaptureForm />
    <div className="dashboard-grid"><div className="stack"><section className="panel daily-panel"><div className="panel-heading"><h2>Seu dia</h2><CalendarDays size={18} aria-hidden="true" /></div>{main && <div className="main-priority"><span className="eyebrow">Prioridade principal</span><p>{main.title}</p></div>}<TaskList tasks={tasks} today={today} empty="Nenhuma tarefa para hoje." /><div className="form-actions"><Link className="text-link" href="/daily">Abrir planejamento<ArrowUpRight size={16} aria-hidden="true" /></Link><Link className="text-link" href={`/daily?date=${shiftDate(today, 1)}`}>Planejar amanhã</Link></div></section><section className="panel"><div className="panel-heading"><h2>Hábitos de hoje</h2><Link className="text-link" href="/habits">Ver hábitos</Link></div><HabitsForDay habits={habitDays} date={today} today={today} /></section></div>
    <section className="panel"><div className="panel-heading"><h2>Áreas da vida</h2><Compass size={18} aria-hidden="true" /></div><ul className="areas-list">{lifeAreas.map((area) => <li key={area.id}>{area.name}</li>)}</ul><Link className="text-link" href="/areas">Ver minhas áreas<ArrowUpRight size={16} aria-hidden="true" /></Link></section></div>
    <section className="panel home-review"><div><h2>Revisão semanal</h2></div><Link className="text-link" href={`/reviews/new?date=${shiftDate(today, -7)}`}>Revisar semana anterior<ArrowUpRight size={16} aria-hidden="true" /></Link></section>
  </>;
}
