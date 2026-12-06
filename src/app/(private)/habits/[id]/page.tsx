import { RelatedSkills } from "@/features/skills/components/related";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { habitHistoryText } from "@/features/daily/habit-period";
import { readHabitGoals } from "@/features/planning/repository";
import { HabitGoalsForm } from "@/features/planning/components/forms";
import { and, asc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { dayLabel, shiftDate } from "@/features/daily/domain";
import { habitHistory } from "@/features/daily/repository";
import { ArchiveHabitButton } from "@/features/daily/components/forms";
import { CancelScheduleButton, PauseForm, ResumeHabitButton, ScheduleForm } from "@/features/routines/components/forms";
import { isPaused } from "@/features/routines/domain";
import { habitPauses, habitSchedules, habits, goals } from "@/lib/db/schema";

export default async function HabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId, today } = await dailyContext(); const { id } = await params;
  const [habit] = await db.select().from(habits).where(and(eq(habits.userId, userId), eq(habits.id, id)));
  if (!habit) notFound();
  const [schedules, pauses, allHistory, linkedGoals, goalOptions] = await Promise.all([
    db.select().from(habitSchedules).where(and(eq(habitSchedules.userId, userId), eq(habitSchedules.habitId, id))).orderBy(asc(habitSchedules.effectiveFrom)),
    db.select().from(habitPauses).where(and(eq(habitPauses.userId, userId), eq(habitPauses.habitId, id))).orderBy(asc(habitPauses.startsOn)),
    habitHistory(db, userId, today),
    readHabitGoals(db, userId, id),
    db.select({ id: goals.id, title: goals.title }).from(goals).where(and(eq(goals.userId, userId), isNull(goals.archivedAt))).orderBy(asc(goals.title)),
  ]);
  const current = schedules.find(schedule => schedule.effectiveFrom <= today && (!schedule.effectiveUntil || schedule.effectiveUntil >= today));
  const future = schedules.find(schedule => schedule.effectiveFrom > today);
  const history = allHistory.filter(row => row.log.habitId === id);
  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return <><div className="page-heading"><div><p className="eyebrow">{habit.archivedAt ? "Hábito arquivado" : isPaused(pauses, today) ? "Pausado hoje" : "Rotina e histórico"}</p><h1>{habit.name}</h1></div><Link className="text-link" href="/habits">Todos os hábitos</Link></div><div className="daily-grid"><div className="stack"><section className="panel"><h2>Metas que este hábito apoia</h2>{linkedGoals.length ? <ul className="linked-list">{linkedGoals.map(goal => <li key={goal.id}><Link className="text-link" href={`/goals/${goal.id}`}>{goal.title}{goal.archivedAt ? " (arquivada)" : ""}</Link></li>)}</ul> : <p className="panel-copy">Escolha os resultados para os quais esta rotina contribui.</p>}{!habit.archivedAt && <HabitGoalsForm id={id} version={habit.version} options={goalOptions} selected={linkedGoals.filter(goal => !goal.archivedAt).map(goal => goal.id)} />}</section><section className="panel"><h2>Regras por período</h2><ol className="schedule-history">{schedules.map(schedule => <li key={schedule.id}><div><strong>{schedule.effectiveFrom > today ? "Agendada" : schedule.effectiveUntil && schedule.effectiveUntil < today ? "Anterior" : "Em vigor"}</strong><span>{dayLabel(schedule.effectiveFrom)}{schedule.effectiveUntil ? ` até ${dayLabel(schedule.effectiveUntil)}` : " em diante"}</span></div><p>{schedule.frequency === "daily" ? "Todos os dias" : schedule.frequency === "weekly" ? `Meta por semana · Semana começa em ${dayNames[schedule.weekStartsOn]}` : schedule.frequency === "monthly" ? "Meta por mês" : schedule.weekdays.map(day => dayNames[day]).join(", ")} · Meta: {Number(schedule.target)} {schedule.unit}</p></li>)}</ol>{future && !habit.archivedAt && <CancelScheduleButton id={id} version={habit.version} />}</section><section className="panel"><h2>Pausas</h2>{pauses.length ? <ul className="pause-list">{pauses.map(pause => <li key={pause.id}><p>{dayLabel(pause.startsOn)}{pause.endsOn ? ` até ${dayLabel(pause.endsOn)}` : " até retomar"}</p>{pause.reason && <p className="panel-copy">{pause.reason}</p>}{!habit.archivedAt && (!pause.endsOn || pause.endsOn > today) && <ResumeHabitButton id={id} version={habit.version} pauseId={pause.id} future={pause.startsOn > today} />}</li>)}</ul> : <p className="panel-copy">Nenhuma pausa registrada.</p>}</section><section className="panel"><h2>Registros dos últimos 30 dias</h2>{history.length ? <ul className="history-list">{history.map(({ log, target, unit, frequency }) => <li key={log.id}><span>{log.date.split("-").reverse().join("/")}</span><span>{habitHistoryText({ quantity: log.quantity, target, unit, frequency, state: log.state })}</span></li>)}</ul> : <ContextHelp label="Registros dos últimos 30 dias">Os registros aparecerão aqui com a meta que valia na data.</ContextHelp>}</section></div>{!habit.archivedAt && <div className="stack"><section className="panel planning-panel"><h2>Mudar frequência ou meta</h2>{future ? <p className="panel-copy">Já há uma mudança agendada. Você pode cancelá-la no histórico de regras.</p> : current ? <ScheduleForm id={id} version={habit.version} tomorrow={shiftDate(today, 1)} current={current} /> : <p className="panel-copy">Não há regra atual para alterar.</p>}</section><section className="panel planning-panel"><h2>Pausar este hábito</h2><PauseForm id={id} version={habit.version} today={today} /></section><section className="panel"><div className="heading-with-help"><h2>Arquivar hábito</h2><ContextHelp label="Arquivar hábito">Remove o hábito das listas ativas e mantém seus registros.</ContextHelp></div><ArchiveHabitButton id={id} version={habit.version} /></section></div>}</div><RelatedSkills db={db} userId={userId} kind="habit" id={id} /><p className="record-management-link"><RemovalLink kind="habit" id={id} /></p></>;
}
