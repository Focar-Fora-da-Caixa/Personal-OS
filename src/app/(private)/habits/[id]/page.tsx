import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { dayLabel, shiftDate } from "@/features/daily/domain";
import { habitHistory } from "@/features/daily/repository";
import { ArchiveHabitButton } from "@/features/daily/components/forms";
import { CancelScheduleButton, PauseForm, ResumeHabitButton, ScheduleForm } from "@/features/routines/components/forms";
import { isPaused } from "@/features/routines/domain";
import { habitPauses, habitSchedules, habits } from "@/lib/db/schema";

export default async function HabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId, today } = await dailyContext(); const { id } = await params;
  const [habit] = await db.select().from(habits).where(and(eq(habits.userId, userId), eq(habits.id, id)));
  if (!habit) notFound();
  const [schedules, pauses, allHistory] = await Promise.all([
    db.select().from(habitSchedules).where(and(eq(habitSchedules.userId, userId), eq(habitSchedules.habitId, id))).orderBy(asc(habitSchedules.effectiveFrom)),
    db.select().from(habitPauses).where(and(eq(habitPauses.userId, userId), eq(habitPauses.habitId, id))).orderBy(asc(habitPauses.startsOn)),
    habitHistory(db, userId, today),
  ]);
  const current = schedules.find(schedule => schedule.effectiveFrom <= today && (!schedule.effectiveUntil || schedule.effectiveUntil >= today));
  const future = schedules.find(schedule => schedule.effectiveFrom > today);
  const history = allHistory.filter(row => row.log.habitId === id);
  const dayNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  return <><div className="page-heading"><div><p className="eyebrow">{habit.archivedAt ? "Hábito arquivado" : isPaused(pauses, today) ? "Pausado hoje" : "Rotina e histórico"}</p><h1>{habit.name}</h1><p>As regras anteriores e os registros feitos continuam preservados.</p></div><Link className="text-link" href="/habits">Todos os hábitos</Link></div><div className="daily-grid"><div className="stack"><section className="panel"><h2>Regras por período</h2><ol className="schedule-history">{schedules.map(schedule => <li key={schedule.id}><div><strong>{schedule.effectiveFrom > today ? "Agendada" : schedule.effectiveUntil && schedule.effectiveUntil < today ? "Anterior" : "Em vigor"}</strong><span>{dayLabel(schedule.effectiveFrom)}{schedule.effectiveUntil ? ` até ${dayLabel(schedule.effectiveUntil)}` : " em diante"}</span></div><p>{schedule.frequency === "daily" ? "Todos os dias" : schedule.weekdays.map(day => dayNames[day]).join(", ")} · Meta: {Number(schedule.target)} {schedule.unit}</p></li>)}</ol>{future && !habit.archivedAt && <CancelScheduleButton id={id} version={habit.version} />}</section><section className="panel"><h2>Pausas</h2>{pauses.length ? <ul className="pause-list">{pauses.map(pause => <li key={pause.id}><p>{dayLabel(pause.startsOn)}{pause.endsOn ? ` até ${dayLabel(pause.endsOn)}` : " até retomar"}</p>{pause.reason && <p className="panel-copy">{pause.reason}</p>}{!habit.archivedAt && (!pause.endsOn || pause.endsOn > today) && <ResumeHabitButton id={id} version={habit.version} pauseId={pause.id} future={pause.startsOn > today} />}</li>)}</ul> : <p className="panel-copy">Nenhuma pausa registrada.</p>}</section><section className="panel"><h2>Registros dos últimos 30 dias</h2>{history.length ? <ul className="history-list">{history.map(({ log, target, unit }) => <li key={log.id}><span>{log.date.split("-").reverse().join("/")}</span><span>{Number(log.quantity)} / {Number(target)} {unit} · {log.state === "completed" ? "Concluído" : "Parcial"}</span></li>)}</ul> : <p className="panel-copy">Os registros aparecerão aqui com a meta que valia na data.</p>}</section></div>{!habit.archivedAt && <div className="stack"><section className="panel planning-panel"><h2>Mudar frequência ou meta</h2>{future ? <p className="panel-copy">Já há uma mudança agendada. Você pode cancelá-la no histórico de regras.</p> : current ? <ScheduleForm id={id} version={habit.version} tomorrow={shiftDate(today, 1)} current={current} /> : <p className="panel-copy">Não há regra atual para alterar.</p>}</section><section className="panel planning-panel"><h2>Pausar este hábito</h2><PauseForm id={id} version={habit.version} today={today} /></section><section className="panel"><h2>Arquivar hábito</h2><p className="panel-copy">Remove o hábito das listas ativas e mantém seus registros.</p><ArchiveHabitButton id={id} version={habit.version} /></section></div>}</div></>;
}
