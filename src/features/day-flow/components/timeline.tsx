import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { HabitsForDay, TaskList } from "@/features/daily/components/views";
import { shiftDate } from "@/features/daily/domain";
import type { listHabitDays, listTasks } from "@/features/daily/repository";
import type { dayFlows } from "@/lib/db/schema";
import { flowAssignments } from "../domain";
import { FlowState } from "./forms";
function itemSummary(tasks: number, habits: number) {
  return [tasks ? `${tasks} ${tasks === 1 ? "tarefa" : "tarefas"}` : "", habits ? `${habits} ${habits === 1 ? "hábito" : "hábitos"}` : ""].filter(Boolean).join(" · ");
}
type Tasks = Awaited<ReturnType<typeof listTasks>>;
type Habits = Awaited<ReturnType<typeof listHabitDays>>;
export function DayTimeline({ day, tasks, habits, date, today }: { day: typeof dayFlows.$inferSelect; tasks: Tasks; habits: Habits; date: string; today: string }) {
  const { groups, remainingTasks, remainingHabits } = flowAssignments(day.blocks, tasks, habits), current = groups.find(row => row.block.state === "todo")?.block.id;
  return <Panel className="day-timeline"><PanelHeader><div className="heading-with-help"><h2>Meu roteiro</h2><ContextHelp label="Momentos do dia">Siga a ordem que planejou. Marque os hábitos e as tarefas dentro de cada momento. Encerrar um bloco apenas sinaliza sua passagem por ele; itens pendentes continuam pendentes. Horários são referências, e compromissos com horário fixo continuam na agenda.</ContextHelp></div><ActionLink  href={`/daily/routine?date=${date}`}>Editar</ActionLink></PanelHeader>
    <ol className="flow-timeline">{groups.map(({ block, tasks: selectedTasks, habits: selectedHabits }, index) => <li key={block.id} data-state={block.state} data-current={block.id === current} id={`moment-${block.id}`}><span className="flow-step" aria-hidden="true">{block.state === "done" ? <Check size={16} /> : String(index + 1).padStart(2, "0")}</span><details open={block.id === current}><summary><span className="flow-moment-name">{block.time && <time>{block.time}</time>}<strong>{block.title}</strong>{(block.state !== "todo" || selectedTasks.length > 0 || selectedHabits.length > 0) && <small>{block.state === "done" ? "Encerrado" : block.state === "skipped" ? "Pulado" : itemSummary(selectedTasks.filter(task => task.status !== "done").length, selectedHabits.length) || "Tarefas concluídas"}</small>}</span><ChevronDown size={17} aria-hidden="true" /></summary><div className="flow-moment-content">{selectedHabits.length > 0 && <HabitsForDay habits={selectedHabits} date={date} today={today} />}{selectedTasks.length > 0 && <TaskList tasks={selectedTasks} today={today} />}{block.action !== "none" && <ActionLink  href={block.action === "inbox" ? "/inbox" : `/daily?date=${shiftDate(date, 1)}`}>{block.action === "inbox" ? "Revisar meu Inbox" : "Organizar o dia seguinte"}</ActionLink>}<FlowState id={day.id} version={day.version} block={block} future={date > today} /></div></details></li>)}</ol>
    {!!(remainingTasks.length || remainingHabits.length) && <details className="disclosure flow-unassigned"><summary>Fora dos blocos · {remainingTasks.length + remainingHabits.length}</summary>{remainingTasks.length > 0 && <TaskList tasks={remainingTasks} today={today} />}{remainingHabits.length > 0 && <HabitsForDay habits={remainingHabits} date={date} today={today} />}</details>}
    {!groups.length && <p className="panel-copy">Adicione momentos para organizar este dia.</p>}
  </Panel>;
}
export function FlowSummary({ day }: { day: typeof dayFlows.$inferSelect }) {
  const current = day.blocks.find(block => block.state === "todo"), done = day.blocks.filter(block => block.state === "done").length;
  return <Panel className="home-flow"><PanelHeader><h2>Meu roteiro</h2><span className="outline-label">{done}/{day.blocks.length} blocos</span></PanelHeader><ol>{day.blocks.map(block => <li key={block.id} data-state={block.state} data-current={current?.id === block.id}><Link href={`/daily?date=${day.date}#moment-${block.id}`}><span aria-hidden="true">{block.state === "done" ? "✓" : "·"}</span>{block.title}</Link></li>)}</ol><ActionLink  href={`/daily?date=${day.date}`}>{current ? "Seguir meu dia" : "Abrir meu dia"}</ActionLink></Panel>;
}
