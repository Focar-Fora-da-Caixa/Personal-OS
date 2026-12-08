import { ContextHelp } from "@/components/ui/context-help";
import { durationLabel, taskWorkload } from "../task-duration";
export function TaskWorkload({ tasks }: { tasks: { status: string; durationMinutes?: number | null }[] }) {
  const total = taskWorkload(tasks);
  if (!total.minutes) return null;
  return <div className="task-workload"><span>{durationLabel(total.minutes)} estimados</span><ContextHelp label="Tempo estimado">Soma das estimativas das tarefas deste período, incluindo as concluídas. Não mede tempo trabalhado nem desconta horários sobrepostos.{total.withoutEstimate > 0 && ` ${total.withoutEstimate} tarefa(s) ainda estão sem estimativa.`}</ContextHelp></div>;
}
