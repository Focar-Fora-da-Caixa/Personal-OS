import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { readIdentity } from "../repository";
import { listHabitDays } from "@/features/daily/repository";
import { HabitsForDay } from "@/features/daily/components/views";
import { ContextHelp } from "@/components/ui/context-help";
export async function DirectionBoard({ db, userId, today, goalId }: { db: MySql2Database<typeof s>; userId: string; today: string; goalId?: string }) {
  const data = await readIdentity(db, userId), goals = data.goals.filter(goal => goal.status !== "canceled");
  const goal = goals.find(row => row.id === goalId) ?? goals.find(row => row.status === "active") ?? goals.find(row => row.status !== "completed") ?? goals[0];
  const traits = goal ? data.traits.filter(trait => data.goalLinks.some(link => link.goalId === goal.id && link.traitId === trait.id)) : [];
  const direct = goal ? await db.select().from(s.habitGoals).where(and(eq(s.habitGoals.userId, userId), eq(s.habitGoals.goalId, goal.id))) : [];
  const habitIds = new Set([...direct.map(link => link.habitId), ...data.habitLinks.filter(link => traits.some(trait => trait.id === link.traitId)).map(link => link.habitId)]);
  const habits = data.habits.filter(habit => habitIds.has(habit.id)), planned = (await listHabitDays(db, userId, today)).filter(row => habitIds.has(row.habit.id)), plannedIds = new Set(planned.map(row => row.habit.id));
  return <section className="direction-board"><PanelHeader><div className="heading-with-help"><h2>Meu caminho</h2><ContextHelp label="Meu caminho">O objetivo dá direção. As qualidades mostram quem você quer ser. Os hábitos colocam isso em prática. Escolha uma meta para ver seus vínculos; os registros de hábitos são os mesmos do restante do app.</ContextHelp></div><ActionLink  href="/identity">Editar identidade</ActionLink></PanelHeader>
    {!!goals.length && <nav className="direction-goals" aria-label="Objetivo em foco">{goals.map(item => <Link key={item.id} href={`/?view=direction&goal=${item.id}`} aria-current={goal?.id === item.id ? "true" : undefined}>{item.title}{item.status === "completed" ? " ✓" : ""}</Link>)}</nav>}
    <div className="direction-posters"><article className="direction-poster"><span className="eyebrow">01 · Objetivo</span><h3>{goal?.title ?? "Aonde quero chegar?"}</h3>{goal ? <><p>{goal.description}</p><div className="direction-measure"><strong>{goal.manualProgress}%</strong><span>{goal.dueDate ? `Prazo: ${goal.dueDate.split("-").reverse().join("/")}` : "Sem prazo definido"}</span></div><Link className="text-link" href={`/goals/${goal.id}`}>Ver meta</Link></> : <Link className="text-link" href="/goals">Definir um objetivo</Link>}</article>
      <article className="direction-poster"><span className="eyebrow">02 · Identidade</span><h3>Quem quero ser</h3>{traits.map(trait => <div className="direction-quality" key={trait.id}><Link href={`/identity/${trait.id}`}><strong>{trait.name}</strong></Link><p>{trait.practice}</p>{trait.valueId && <small>{data.values.find(value => value.id === trait.valueId)?.name}</small>}</div>)}{!traits.length && <Link className="text-link" href={goal ? `/identity?goal=${goal.id}` : "/identity"}>Ligar uma qualidade a este caminho</Link>}</article>
      <article className="direction-poster"><span className="eyebrow">03 · Rotina</span><h3>O que pratico</h3>{planned.length > 0 && <HabitsForDay habits={planned} date={today} today={today} />}{habits.filter(habit => !plannedIds.has(habit.id)).map(habit => <p key={habit.id}><Link className="text-link" href={`/habits/${habit.id}`}>{habit.name}</Link><small className="direction-not-today">Sem execução prevista para hoje</small></p>)}{!habits.length && <Link className="text-link" href="/identity">Ligar hábitos à minha identidade</Link>}<Link className="text-link" href="/daily">Viver meu dia</Link></article></div>
    <details className="disclosure"><summary>Meus valores</summary><div className="identity-values">{data.values.map(value => <div key={value.id}><strong>{value.name}</strong><p>{value.definition}</p></div>)}</div></details>
  </section>;
}
