import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { TaskView } from "./forms";
import { TaskMoveForm } from "./task-move-form";

const columns = [
  { status: "inbox", title: "Inbox" },
  { status: "todo", title: "A fazer" },
  { status: "in_progress", title: "Em andamento" },
  { status: "done", title: "Concluídas" },
  { status: "canceled", title: "Canceladas" },
] as const;

export function TaskBoard({ tasks, today, filter = "all" }: { tasks: TaskView[]; today: string; filter?: string }) {
  const visible = columns.filter(column => filter === "done" ? column.status === "done" : filter === "open" ? column.status !== "done" && column.status !== "canceled" : true);
  return <><ContextHelp label="Quadro de tarefas">Escolha o status no cartão e use Mover. A tarefa mantém sua data e seus vínculos.</ContextHelp><div className="task-board" role="region" aria-label="Quadro de tarefas" tabIndex={0}>
    {visible.map(column => {
      const items = tasks.filter(task => task.status === column.status);
      return <section className="board-column" key={column.status} aria-label={column.title} data-status={column.status}>
        <div className="board-column-heading"><h3>{column.title}</h3><span aria-label={`${items.length} tarefas`}>{items.length}</span></div>
        {items.length ? <ul className="board-cards">{items.map(task => <Panel as="li" density="compact" key={`${task.id}:${task.version}`} className="board-card" data-status={task.status}>
          <h4><Link href={`/tasks/${task.id}`}>{task.title}</Link></h4>
          <span className="board-date" data-overdue={!!task.scheduledDate && task.scheduledDate < today && task.status !== "done" && task.status !== "canceled"}>{task.scheduledDate === today ? "Hoje" : task.scheduledDate ? task.scheduledDate.split("-").reverse().join("/") : "Sem data"}</span>
          <TaskMoveForm task={task} />
          <ActionLink indicator={false}  href={`/tasks/${task.id}`}>Abrir tarefa<ArrowUpRight size={14} aria-hidden="true" /></ActionLink>
        </Panel>)}</ul> : <p className="board-empty">Nenhuma tarefa.</p>}
      </section>;
    })}
  </div></>;
}
