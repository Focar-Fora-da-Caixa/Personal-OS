import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { ViewSwitch } from "@/components/views/view-switch";
import { TaskBoard } from "./task-board";
import { dailyContext } from "../context";
import { listTasks } from "../repository";
import { CaptureForm } from "./forms";
import { TaskList } from "./views";

export async function TasksPage({ inbox, filter = "open", view = "list" }: { inbox: boolean; filter?: string; view?: string }) {
  const { db, userId, today } = await dailyContext();
  const all = await listTasks(db, userId);
  const selected = ["open", "done", "all"].includes(filter) ? filter : "open";
  const selectedView = !inbox && view === "board" ? "board" : "list";
  const tasks = inbox ? all.filter(task => task.status === "inbox") : all.filter(task => selected === "all" || (selected === "done" ? task.status === "done" : !["done", "canceled"].includes(task.status)));
  return <><div className="page-heading"><div><p className="eyebrow">{inbox ? "Capture agora. Organize depois." : "Tudo em um só lugar"}</p><h1>{inbox ? "Inbox" : "Suas tarefas."}</h1><p>{inbox ? "Guarde o que surgir. Depois, escolha uma data em “Editar e planejar”." : "As mesmas tarefas que aparecem no seu planejamento diário."}</p></div><Link href="/daily" className="button quiet">Planejar o dia</Link></div><section className="panel"><div className="panel-heading"><h2>{inbox ? "Captura rápida" : selectedView === "board" ? "Quadro de tarefas" : "Lista de tarefas"}</h2><Link className="text-link" href="/tasks/recurring">Tarefas recorrentes</Link></div><CaptureForm />{!inbox && <div className="task-toolbar"><ViewSwitch path="/tasks" view={selectedView} filter={selected} /><nav className="filter-tabs" aria-label="Filtrar tarefas">{[["open", "Em aberto"], ["done", "Concluídas"], ["all", "Todas"]].map(([value, label]) => <Link key={value} aria-current={selected === value ? "page" : undefined} href={`/tasks?filter=${value}&view=${selectedView}`}>{label}</Link>)}</nav></div>}{selectedView === "board" ? <TaskBoard tasks={tasks} today={today} filter={selected} /> : <TaskList tasks={tasks} today={today} empty={inbox ? "Inbox vazio. Capture uma tarefa quando precisar." : "Nenhuma tarefa neste filtro."} />}</section><p className="record-management-link"><RemovalLink kind="task" /></p></>;
}
