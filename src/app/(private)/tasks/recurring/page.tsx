import Link from "next/link";
import { eq, sql } from "drizzle-orm";
import { dailyContext } from "@/features/daily/context";
import { planningOptions } from "@/features/planning/repository";
import { GenerateButton, RecurrenceForm, RecurrenceToggle } from "@/features/routines/components/forms";
import { listRecurrences, materializeRecurrences } from "@/features/routines/repository";
import { tasks } from "@/lib/db/schema";

export default async function RecurringTasksPage() {
  const { db, userId, today } = await dailyContext();
  await materializeRecurrences(db, userId);
  const [rules, options, counts] = await Promise.all([listRecurrences(db, userId), planningOptions(db, userId), db.select({ ruleId: tasks.recurrenceRuleId, count: sql<number>`count(*)` }).from(tasks).where(eq(tasks.userId, userId)).groupBy(tasks.recurrenceRuleId)]);
  const weekdays = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  return <><div className="page-heading"><div><p className="eyebrow">Uma regra, ocorrências independentes</p><h1>Tarefas recorrentes.</h1><p>Planeje o que se repete e preserve o histórico de cada execução.</p></div><Link className="text-link" href="/tasks">Todas as tarefas</Link></div><div className="daily-grid"><div className="stack"><section className="panel"><h2>Como a geração funciona</h2><p className="panel-copy">Ao abrir as listas de tarefas, o Personal OS prepara os próximos 30 dias. Pausar impede novas gerações; as tarefas já criadas continuam no planejamento e podem ser editadas individualmente. Retomar não cria atrasados do período sem acesso ou pausado.</p><p className="panel-copy">Projetos e áreas arquivados interrompem a geração das séries vinculadas.</p><div className="form-actions"><GenerateButton /><Link className="text-link" href="/weekly">Ver minha semana</Link></div></section>{rules.length ? rules.map(rule => {
    const ended = !!rule.endsOn && rule.endsOn < today;
    return <article className="panel" key={rule.id}><div className="panel-heading"><h2>{rule.title}</h2><span className="outline-label">{ended ? "Encerrada" : rule.active ? "Ativa" : "Geração pausada"}</span></div><p className="panel-copy">{rule.frequency === "daily" ? `A cada ${rule.interval} dia(s)` : rule.frequency === "monthly" ? `Dia ${rule.monthDay}, a cada ${rule.interval} mês(es)` : `${rule.weekdays.map(day => weekdays[day]).join(", ")}, a cada ${rule.interval} semana(s)`}</p><p className="panel-copy">Desde {rule.startsOn.split("-").reverse().join("/")}{rule.endsOn ? ` até ${rule.endsOn.split("-").reverse().join("/")}` : " · Sem data final"}. {Number(counts.find(count => count.ruleId === rule.id)?.count ?? 0)} ocorrências criadas, incluindo arquivadas.</p>{!ended && <div className="routine-control"><RecurrenceToggle id={rule.id} version={rule.version} active={rule.active} /></div>}</article>;
  }) : <section className="panel"><h2>O que se repete na sua rotina?</h2><p className="panel-copy">Crie uma série diária, em dias específicos ou mensal. Cada ocorrência será uma tarefa própria.</p></section>}</div><section className="panel planning-panel"><h2>Nova série</h2><RecurrenceForm options={options} today={today} /></section></div></>;
}
