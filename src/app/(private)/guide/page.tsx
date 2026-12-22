import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { GuideArrival } from "@/features/guide/components/arrival";
import { ApplyFlow } from "@/features/day-flow/components/forms";
import { and, eq } from "drizzle-orm";
import { guideSteps } from "@/lib/db/schema";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel, shiftDate } from "@/features/daily/domain";
import { listTasks, listHabitDays, readPlan } from "@/features/daily/repository";
import { readWeek, planningOptions } from "@/features/planning/repository";
import { readGuide } from "@/features/guide/repository";
import { PreparationForm, GuideDecision } from "@/features/guide/components/forms";
import { PlanningAgenda } from "@/features/calendar/components/planning-agenda";
import { TaskList, HabitsForDay } from "@/features/daily/components/views";
import { CaptureForm } from "@/features/daily/components/forms";
import { DailyReviewLink } from "@/features/reviews/components/daily-review-link";
import { readReviewPeriod } from "@/features/reviews/repository";
import { DayTimeline } from "@/features/day-flow/components/timeline";
import { readFlow } from "@/features/day-flow/repository";
import { RemovalLink } from "@/features/removal/link";

export default async function GuidePage({ searchParams }: { searchParams: Promise<{ stage?: string; date?: string }> }) {
  const ctx = await dailyContext(), query = await searchParams;
  const snapshot = await readGuide(ctx.db, ctx.userId, ctx.timezone, ctx.weekStartsOn, new Date(), true);
  const stage = query.stage ?? snapshot.next?.kind ?? "overview";
  const suggestedDate = !query.stage && snapshot.next ? new URL(snapshot.next.href, "https://guide.local").searchParams.get("date") : null;
  const requested = civilDate.safeParse(query.date ?? suggestedDate).data;
  const date = requested ?? (stage === "week" ? snapshot.stages[0].startsOn : ctx.today);
  const current = snapshot.stages.find(item => item.key === stage);
  const title = stage === "week" ? "Preparar minha semana" : stage === "day" ? date === ctx.today ? "Preparar meu dia" : "Preparar amanhã" : stage === "close" ? "Encerrar meu dia" : stage === "execution" ? "Viver meu dia" : "Meu guia";
  const allTasks = stage !== "overview" ? await listTasks(ctx.db, ctx.userId) : [];
  if ((stage === "day" && ![ctx.today, shiftDate(ctx.today, 1)].includes(date)) || ((stage === "close" || stage === "execution") && date !== ctx.today)) notFound();
  let content;
  if (stage === "day" || stage === "week") {
    const week = await readWeek(ctx.db, ctx.userId, date, ctx.weekStartsOn);
    const currentWeek = await readWeek(ctx.db, ctx.userId, ctx.today, ctx.weekStartsOn), nextWeek = await readWeek(ctx.db, ctx.userId, shiftDate(currentWeek.endsOn, 1), ctx.weekStartsOn);
    if (stage === "week" && ![currentWeek.startsOn, nextWeek.startsOn].includes(date)) notFound();
    const day = await readPlan(ctx.db, ctx.userId, date), start = stage === "week" ? week.startsOn : date, end = stage === "week" ? week.endsOn : date;
    const plan = stage === "week" ? week.plan : day.plan, selected = stage === "week" ? week.priorities : day.priorities;
    const slotNumbers = stage === "week" ? [1, 2, 3] : [0, 1, 2, 3];
    const [checkpoint] = await ctx.db.select().from(guideSteps).where(and(eq(guideSteps.userId, ctx.userId), eq(guideSteps.kind, stage), eq(guideSteps.startsOn, start)));
    const options = await planningOptions(ctx.db, ctx.userId);
    const focusContext = stage === "week" ? <div className="guide-context"><h2>Objetivos em vista</h2>{options.goals.length ? <ul className="guide-goal-links">{options.goals.slice(0, 8).map(goal => <li key={goal.id}><ActionLink variant="item" href={`/goals/${goal.id}`}>{goal.title}</ActionLink></li>)}</ul> : <ActionLink  href="/goals">Ver minhas metas</ActionLink>}</div> : <div className="guide-context"><h2>Foco da semana</h2>{week.plan?.notes ? <p>{week.plan.notes}</p> : <ActionLink  href={`/weekly?date=${date}`}>Ver minha semana</ActionLink>}</div>;
    const overdue = allTasks.filter(task => task.scheduledDate && task.scheduledDate < ctx.today && task.status !== "done" && task.status !== "canceled");
    const routine = stage === "day" ? await readFlow(ctx.db, ctx.userId, date) : null;
    const context = <>{focusContext}{routine && <div className="guide-context"><h2>Roteiro do dia</h2>{routine.day ? <ActionLink  href={`/daily?date=${date}`}>Revisar meus momentos</ActionLink> : routine.template?.blocks.length ? <ApplyFlow date={date} templateVersion={routine.template.version} /> : <ActionLink  href="/daily/routine">Montar minha rotina</ActionLink>}</div>}{overdue.length > 0 && <details className="disclosure"><summary>Pendências anteriores · {overdue.length}</summary><TaskList tasks={overdue.slice(0, 10)} today={ctx.today} /><ActionLink  href="/tasks">Ver todas as tarefas</ActionLink></details>}</>;
    content = <><PreparationForm key={stage + start} kind={stage} date={start} version={checkpoint?.version ?? 0} planVersion={plan?.version ?? 0} notes={plan?.notes ?? ""} slots={slotNumbers.map(slot => selected.find(row => row.slot === slot)?.taskId ?? "")} tasks={allTasks.filter(task => task.scheduledDate && task.scheduledDate >= start && task.scheduledDate <= end && task.status !== "canceled")} context={context} capture={stage === "day" ? <CaptureForm date={date} /> : undefined} agenda={<Suspense fallback={<p role="status">Carregando compromissos…</p>}><PlanningAgenda db={ctx.db} userId={ctx.userId} tasks={allTasks} date={date} timezone={ctx.timezone} weekStartsOn={stage === "week" ? ctx.weekStartsOn : undefined} /></Suspense>} /><ActionGroup className="guide-links"><ActionLink  href={stage === "week" ? `/weekly?date=${date}` : `/daily?date=${date}`}>Abrir planejamento completo</ActionLink><ActionLink  href="/inbox">Organizar tarefas do Inbox</ActionLink></ActionGroup>{date === current?.startsOn && <GuideDecision kind={stage} date={date} version={checkpoint?.version ?? 0} confirmed={checkpoint?.state === "confirmed"} paused={checkpoint?.state === "skipped" || (checkpoint?.state === "snoozed" && !!checkpoint.snoozedUntil && checkpoint.snoozedUntil.getTime() > Date.parse(snapshot.generatedAt))} />}</>;
  } else if (stage === "execution") {
    const habits = await listHabitDays(ctx.db, ctx.userId, date), { day } = await readFlow(ctx.db, ctx.userId, date), tasks = allTasks.filter(task => task.scheduledDate === date);
    const overdue = allTasks.filter(task => task.scheduledDate && task.scheduledDate < date && task.status !== "done" && task.status !== "canceled");
    content = <><CaptureForm date={date} />{overdue.length > 0 && <section className="panel"><h2>Pendências anteriores · {overdue.length}</h2><TaskList tasks={overdue.slice(0, 10)} today={ctx.today} /><ActionLink  href="/tasks">Ver todas as tarefas</ActionLink></section>}{day ? <DayTimeline day={day} tasks={tasks} habits={habits} date={date} today={ctx.today} /> : <><section className="panel"><h2>Tarefas de hoje</h2><TaskList tasks={tasks} today={ctx.today} /></section><section className="panel"><h2>Hábitos de hoje</h2><HabitsForDay habits={habits} date={date} today={ctx.today} /></section></>}<ActionLink  href="/daily">Abrir meu dia completo</ActionLink></>;
  } else if (stage === "close") {
    const closure = await readReviewPeriod(ctx.db, ctx.userId, date, "daily", ctx.weekStartsOn), tasks = allTasks.filter(task => task.scheduledDate && task.scheduledDate <= date && task.status !== "done" && task.status !== "canceled");
    content = <><section className="panel"><h2>O que ficou para decidir</h2><TaskList tasks={tasks} today={ctx.today} empty="Nenhuma tarefa pendente neste dia." /></section><DailyReviewLink date={date} today={ctx.today} review={closure.review} /><ActionGroup className="guide-links"><ActionLink  href={`/guide?stage=day&date=${shiftDate(ctx.today, 1)}`}>Preparar amanhã</ActionLink><ActionLink  href="/daily">Ajustar pendências no meu dia</ActionLink></ActionGroup>{closure.review?.state !== "completed" && current && <GuideDecision kind="close" date={date} version={current.version} paused={current.deferred} />}</>;
  } else content = <section className="panel"><h2>Seu ciclo de planejamento</h2><ul className="guide-overview">{snapshot.stages.map(item => <li key={item.key} data-tone={item.state}><Link href={item.href}><strong>{item.label}</strong><span>{item.detail}</span></Link></li>)}</ul></section>;
  return <><GuideArrival phase={stage + date} /><PageHeader><div><p className="eyebrow">{dayLabel(date)}</p><h1 id="guide-title" tabIndex={-1}>{title}</h1></div><ActionLink  href="/settings/guide">Meus horários</ActionLink></PageHeader><div className="guide-page">{content}</div><p className="record-management-link"><RemovalLink kind="guide-step" /></p></>;
}
