import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { dailyContext } from "@/features/daily/context";
import { civilDate, dayLabel } from "@/features/daily/domain";
import { listTasks } from "@/features/daily/repository";
import { readFlow, flowOptions } from "@/features/day-flow/repository";
import { FlowEditor } from "@/features/day-flow/components/forms";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
export default async function RoutinePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { db, userId, today } = await dailyContext(), query = await searchParams;
  const selected = civilDate.safeParse(query.date).data, date = selected ?? today;
  const [{ template, day }, options, allTasks] = await Promise.all([readFlow(db, userId, date), flowOptions(db, userId), selected ? listTasks(db, userId) : Promise.resolve([])]);
  const target = selected ? "day" : "template", row = selected ? day : template;
  return <><PageHeader><div><p className="eyebrow">{selected ? dayLabel(date) : "Minha rotina"}</p><h1>{selected ? "Roteiro deste dia" : "Meu roteiro"}</h1></div><ActionLink  href={`/daily?date=${date}`}>Voltar ao dia</ActionLink></PageHeader><Panel><PanelHeader><h2>Um momento de cada vez</h2><ContextHelp label="Roteiro">Organize até 16 momentos na ordem que prefere, com horários opcionais. O modelo é copiado quando você o aplica a um dia; alterações futuras não reescrevem os dias anteriores. Focos reúnem somente as tarefas já planejadas para aquela data. Os hábitos aparecem nos dias previstos em suas regras. Encerrar um bloco não conclui suas tarefas nem hábitos.</ContextHelp></PanelHeader><FlowEditor key={target + date} target={target} date={date} version={row?.version ?? 0} blocks={row?.blocks ?? []} options={options} tasks={allTasks.filter(task => task.scheduledDate === date && task.status !== "canceled")} /></Panel>{row && <RemovalLink kind={selected ? "day-flow" : "day-flow-template"} id={row.id} />}</>;
}
