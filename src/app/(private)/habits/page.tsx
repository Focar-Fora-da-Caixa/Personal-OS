import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { habitHistoryText } from "@/features/daily/habit-period";
import { and, asc, eq, isNull } from "drizzle-orm";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel } from "@/features/daily/domain";
import { habitHistory, listHabitDays } from "@/features/daily/repository";
import { habits as habitTable } from "@/lib/db/schema";
import { listUserAreas } from "@/features/settings/repository";
import { ArchiveHabitButton, HabitForm } from "@/features/daily/components/forms";
import { DayNavigation, HabitsForDay } from "@/features/daily/components/views";

export default async function HabitsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { db, userId, today } = await dailyContext();
  const date = civilDate.safeParse((await searchParams).date).data ?? today;
  const [planned, history, areas, habits] = await Promise.all([listHabitDays(db, userId, date), habitHistory(db, userId, date), listUserAreas(db, userId), db.select().from(habitTable).where(and(eq(habitTable.userId, userId), isNull(habitTable.archivedAt))).orderBy(asc(habitTable.createdAt))]);
  return <><PageHeader><div><h1>Hábitos</h1></div></PageHeader><DayNavigation date={date} today={today} path="/habits" />
    <div className="daily-grid"><div className="stack"><section className="panel"><PanelHeader><h2>{dayLabel(date)}</h2></PanelHeader><HabitsForDay habits={planned} date={date} today={today} /></section><section className="panel"><h2>Registros dos últimos 30 dias</h2>{history.length ? <ul className="history-list">{history.map(({ log, name, unit, target, frequency }) => <li key={log.id}><div><strong>{name}</strong><span>{log.date.split("-").reverse().join("/")}</span></div><span>{habitHistoryText({ quantity: log.quantity, target, unit, frequency, state: log.state })}</span></li>)}</ul> : <ContextHelp label="Registros dos últimos 30 dias">Seus registros aparecerão aqui. Dias sem registro ficam em branco.</ContextHelp>}</section><section className="panel"><h2>Hábitos ativos</h2>{habits.length ? <ul className="manage-habits">{habits.map(habit => <li key={habit.id}><ActionLink  href={`/habits/${habit.id}`}>{habit.name} · Gerenciar</ActionLink><ArchiveHabitButton id={habit.id} version={habit.version} /></li>)}</ul> : <p className="panel-copy">Crie seu primeiro hábito ao lado.</p>}</section></div><section className="panel planning-panel"><h2>Novo hábito</h2><HabitForm areas={areas} /></section></div>
  <p className="record-management-link"><RemovalLink kind="habit" /></p></>;
}
