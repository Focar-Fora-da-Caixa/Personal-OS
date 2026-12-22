import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { readFlow } from "@/features/day-flow/repository";
import { ApplyFlow } from "@/features/day-flow/components/forms";
import { DayTimeline } from "@/features/day-flow/components/timeline";
import { DailyReviewLink } from "@/features/reviews/components/daily-review-link";
import { readReviewPeriod } from "@/features/reviews/repository";
import { TaskWorkload } from "@/features/daily/components/task-workload";
import { Suspense } from "react";
import { PlanningAgenda } from "@/features/calendar/components/planning-agenda";
import { RelatedJournal } from "@/features/journal/components/related";
import { RemovalLink } from "@/features/removal/link";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel } from "@/features/daily/domain";
import { listHabitDays, listTasks, readPlan } from "@/features/daily/repository";
import { CaptureForm, PlanForm } from "@/features/daily/components/forms";
import { DayNavigation, HabitsForDay, TaskList } from "@/features/daily/components/views";

export default async function DailyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { db, userId, today, timezone, weekStartsOn } = await dailyContext();
  const query = await searchParams;
  const date = civilDate.safeParse(query.date).data ?? today;
  const [allTasks, { plan, priorities }, habits, closure, flow] = await Promise.all([listTasks(db, userId), readPlan(db, userId, date), listHabitDays(db, userId, date), readReviewPeriod(db, userId, date, "daily", weekStartsOn), readFlow(db, userId, date)]);
  const tasks = allTasks.filter(task => task.scheduledDate === date);
  const slots = Array.from({ length: 4 }, (_, slot) => priorities.find(priority => priority.slot === slot)?.taskId ?? "");
  return <><PageHeader><div><p className="eyebrow">{dayLabel(date)}</p><h1>Meu dia</h1></div><NativeActionLink  href="#day-appointments">Agenda do dia</NativeActionLink></PageHeader><DayNavigation date={date} today={today} path="/daily" />
    <div className="daily-grid daily-page-grid"><div className="stack">{flow.day ? <><DayTimeline day={flow.day} tasks={tasks} habits={habits} date={date} today={today} /><CaptureForm date={date} /></> : <><section className="panel"><PanelHeader><h2>Um dia com a sua cara</h2><ActionLink  href="/daily/routine">Meu modelo</ActionLink></PanelHeader>{flow.template?.blocks.length ? <ApplyFlow date={date} templateVersion={flow.template.version} /> : <ActionLink indicator={false}  href="/daily/routine">Montar meu roteiro</ActionLink>}<ActionLink  href={`/daily/routine?date=${date}`}>Criar só para este dia</ActionLink></section><section className="panel"><PanelHeader><h2>Tarefas do dia</h2><span className="outline-label">{tasks.filter(task => task.status === "done").length} de {tasks.filter(task => task.status !== "canceled").length} concluídas</span></PanelHeader><TaskWorkload tasks={tasks} /><CaptureForm date={date} /><TaskList tasks={tasks} today={today} empty="Adicione uma tarefa para começar a planejar este dia." /><ActionLink  href="/inbox">Escolher tarefas do Inbox</ActionLink></section><section className="panel"><PanelHeader><h2>Hábitos previstos</h2><ActionLink  href="/habits">Gerenciar</ActionLink></PanelHeader><HabitsForDay habits={habits} date={date} today={today} /></section></>}<div id="day-appointments"><Suspense fallback={<section className="panel" role="status">Carregando compromissos…</section>}><PlanningAgenda tasks={allTasks} db={db} userId={userId} date={date} timezone={timezone} /></Suspense></div></div>
    <section className="panel planning-panel"><PanelHeader><h2>O que importa neste dia</h2></PanelHeader><p className="panel-copy">Escolha entre as tarefas planejadas para esta data.</p><PlanForm key={date} date={date} version={plan?.version ?? 0} notes={plan?.notes ?? ""} slots={slots} tasks={tasks} /></section></div>
  <DailyReviewLink date={date} today={today} review={closure.review} /><RelatedJournal db={db} userId={userId} context={{ date }} /><p className="record-management-link"><RemovalLink kind="daily-plan" /></p></>;
}
