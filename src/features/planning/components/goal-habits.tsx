import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import { and, eq, gte, isNull, lte, or } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { listHabitDays } from "@/features/daily/repository";
import { HabitsForDay } from "@/features/daily/components/views";
import { readGoalHabits } from "../repository";

export async function GoalHabits({ db, userId, goalId, today }: { db: MySql2Database<typeof s>; userId: string; goalId: string; today: string }) {
  const [linked, planned, pauses] = await Promise.all([
    readGoalHabits(db, userId, goalId), listHabitDays(db, userId, today),
    db.select({ habitId: s.habitPauses.habitId }).from(s.habitPauses).where(and(eq(s.habitPauses.userId, userId), lte(s.habitPauses.startsOn, today), or(isNull(s.habitPauses.endsOn), gte(s.habitPauses.endsOn, today)))),
  ]);
  return <section className="panel goal-habits"><PanelHeader><h2>Hábitos que apoiam esta meta</h2><ActionLink  href="/habits">Ver hábitos</ActionLink></PanelHeader>
    <ContextHelp label="Como funciona">O placar do percurso acompanha tarefas. Os hábitos e seus registros são acompanhados separadamente aqui.</ContextHelp>
    {linked.length ? <ul className="goal-habit-list">{linked.map(habit => {
      const day = planned.find(row => row.habit.id === habit.id);
      const label = habit.archivedAt ? "Arquivado" : pauses.some(pause => pause.habitId === habit.id) ? "Pausado hoje" : day ? "Previsto hoje" : "Sem execução prevista hoje";
      return <li key={habit.id}>
        <span className="outline-label">{label}</span>
        {day && !habit.archivedAt ? <HabitsForDay habits={[day]} date={today} today={today} /> : <h3>{habit.name}</h3>}
        <Link className="text-link" href={`/habits/${habit.id}`}>Gerenciar {habit.name}</Link>
      </li>;
    })}</ul> : <div className="list-empty"><ContextHelp label="Como funciona">Abra um hábito e escolha esta meta em “Metas vinculadas”. Uma mesma rotina pode apoiar mais de uma meta.</ContextHelp><Link className="text-link" href="/habits">Escolher um hábito</Link></div>}
  </section>;
}
