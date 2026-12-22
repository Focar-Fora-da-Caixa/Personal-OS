import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { TaskWorkload } from "@/features/daily/components/task-workload";
import { Suspense } from "react";
import { PlanningAgenda } from "@/features/calendar/components/planning-agenda";
import { RemovalLink } from "@/features/removal/link";
import { WeekReviewLink } from "@/features/reviews/components/views";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel, shiftDate } from "@/features/daily/domain";
import { listTasks } from "@/features/daily/repository";
import { TaskList } from "@/features/daily/components/views";
import { readWeek } from "@/features/planning/repository";
import { WeekForm } from "@/features/planning/components/forms";

export default async function WeeklyPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { db, userId, today, weekStartsOn, timezone } = await dailyContext();
  const date = civilDate.safeParse((await searchParams).date).data ?? today;
  const [week, allTasks] = await Promise.all([readWeek(db, userId, date, weekStartsOn), listTasks(db, userId)]);
  const tasks = allTasks.filter(task => task.scheduledDate && task.scheduledDate >= week.startsOn && task.scheduledDate <= week.endsOn && task.status !== "canceled");
  const slots = [1, 2, 3].map(slot => week.priorities.find(priority => priority.slot === slot)?.taskId ?? "");
  return <><PageHeader><div><p className="eyebrow">{dayLabel(week.startsOn)} a {dayLabel(week.endsOn)}</p><h1>Minha semana</h1></div></PageHeader><nav className="day-navigation" aria-label="Selecionar semana"><div className="day-links"><ActionLink indicator={false}  href={`/weekly?date=${shiftDate(week.startsOn, -7)}`}>Anterior</ActionLink><ActionLink indicator={false}  variant="primary" href="/weekly">Esta semana</ActionLink><ActionLink indicator={false}  href={`/weekly?date=${shiftDate(week.startsOn, 7)}`}>Próxima</ActionLink></div><ActionLink  href="/inbox">Organizar Inbox</ActionLink></nav><div className="daily-grid"><div className="week-days">{Array.from({ length: 7 }, (_, offset) => {
    const day = shiftDate(week.startsOn, offset); const planned = tasks.filter(task => task.scheduledDate === day);
    return <Panel key={day} className={`week-day ${day === today ? "is-today" : ""}`}><PanelHeader><h2>{dayLabel(day)}</h2><ActionLink  href={`/daily?date=${day}`}>Planejar dia</ActionLink></PanelHeader><TaskWorkload tasks={planned} /><TaskList tasks={planned} today={today} empty="Sem tarefas planejadas." /></Panel>;
  })}</div><div className="stack weekly-sidebar"><Suspense fallback={<Panel role="status">Carregando compromissos…</Panel>}><PlanningAgenda tasks={allTasks} db={db} userId={userId} date={date} timezone={timezone} weekStartsOn={weekStartsOn} /></Suspense><Panel className="planning-panel"><h2>Foco da semana</h2><TaskWorkload tasks={tasks} /><p className="panel-copy">Escolha entre as tarefas distribuídas nos dias desta semana.</p><WeekForm key={week.startsOn} startsOn={week.startsOn} version={week.plan?.version ?? 0} notes={week.plan?.notes ?? ""} slots={slots} tasks={tasks} /></Panel><WeekReviewLink startsOn={week.startsOn} endsOn={week.endsOn} today={today} /></div></div><p className="record-management-link"><RemovalLink kind="weekly-plan" /></p></>;
}
