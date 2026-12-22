import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { dailyContext } from "@/features/daily/context";
import { planningOptions } from "@/features/planning/repository";
import { GenerateButton, RecurrenceForm, RecurrenceToggle } from "@/features/routines/components/forms";
import { listRecurrences, materializeRecurrences } from "@/features/routines/repository";
import { todayIn } from "@/features/daily/domain";
import { recurrencePreview } from "@/features/routines/domain";
import { tasks, projects } from "@/lib/db/schema";

export default async function RecurringTasksPage() {
  const { db, userId, today } = await dailyContext();
  await materializeRecurrences(db, userId);
  const [rules, options, counts, archivedProjects] = await Promise.all([listRecurrences(db, userId), planningOptions(db, userId), db.select({ ruleId: tasks.recurrenceRuleId, count: sql<number>`count(*)` }).from(tasks).where(eq(tasks.userId, userId)).groupBy(tasks.recurrenceRuleId), db.select().from(projects).where(and(eq(projects.userId, userId), isNotNull(projects.archivedAt)))]);
  const modelOptions = { ...options, projects: [...options.projects, ...archivedProjects] };
  const weekdays = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  return <><PageHeader><div><h1>Tarefas recorrentes.</h1></div><ActionLink  href="/tasks">Todas as tarefas</ActionLink></PageHeader><div className="daily-grid"><div className="stack"><section className="panel"><div className="heading-with-help"><div className="heading-with-help"><h2>Séries de tarefas</h2><ContextHelp label="Séries de tarefas">Uma série prepara tarefas para os próximos 30 dias. Pausar interrompe novas gerações e mantém as tarefas já criadas. Alterações do modelo valem para ocorrências futuras. Áreas e projetos arquivados suspendem a geração.</ContextHelp></div></div><ActionGroup><GenerateButton /><ActionLink  href="/weekly">Ver minha semana</ActionLink></ActionGroup></section>{rules.length ? rules.map(rule => {
    const ruleToday = todayIn(rule.timezone);
    const preview = recurrencePreview(rule, ruleToday);
    const ended = !!rule.endsOn && rule.endsOn < ruleToday;
    return <article className="panel recurrence-card" key={rule.id} aria-label={`Série ${rule.title}`}><PanelHeader><h2>{rule.title}</h2><span className="outline-label">{ended ? "Encerrada" : rule.active ? "Ativa" : "Geração pausada"}</span></PanelHeader><p className="panel-copy">{rule.frequency === "daily" ? `A cada ${rule.interval} dia(s)` : rule.frequency === "monthly" ? `Dia ${rule.monthDay}, a cada ${rule.interval} mês(es)` : `${rule.weekdays.map(day => weekdays[day]).join(", ")}, a cada ${rule.interval} semana(s)`}</p><p className="panel-copy">Desde {rule.startsOn.split("-").reverse().join("/")}{rule.endsOn ? ` até ${rule.endsOn.split("-").reverse().join("/")}` : " · Sem data final"}. {Number(counts.find(count => count.ruleId === rule.id)?.count ?? 0)} ocorrências criadas, incluindo arquivadas.</p><div className="recurrence-preview"><h3>Prévia do modelo</h3><p>{preview.from > preview.until ? "O período atual da série não prevê novas ocorrências." : `Novas ocorrências podem ser geradas a partir de ${preview.from.split("-").reverse().join("/")}.`}</p>{preview.dates.length ? <ul aria-label="Primeiras datas projetadas">{preview.dates.map(date => <li key={date}>{date.split("-").reverse().join("/")}</li>)}</ul> : <p className="field-help">Nenhuma ocorrência na janela projetada de até 30 dias.</p>}<ContextHelp label="Prévia do modelo">Até cinco datas projetadas. A prévia não cria tarefas; geração pausada e vínculos arquivados continuam bloqueando novas ocorrências.</ContextHelp></div><details className="recurrence-editor"><summary>Editar modelo</summary><RecurrenceForm rule={rule} options={modelOptions} today={today} /></details>{!ended && <div className="routine-control"><RecurrenceToggle id={rule.id} version={rule.version} active={rule.active} /></div>}<RemovalLink kind="task-rule" id={rule.id} /></article>;
  }) : <section className="panel"><div className="heading-with-help"><h2>Nenhuma série</h2><ContextHelp label="Nenhuma série">Crie uma série diária, em dias específicos ou mensal. Cada ocorrência será uma tarefa própria.</ContextHelp></div></section>}</div><section className="panel planning-panel"><h2>Nova série</h2><RecurrenceForm options={options} today={today} /></section></div><p className="record-management-link"><RemovalLink kind="task-rule" /></p></>;
}
