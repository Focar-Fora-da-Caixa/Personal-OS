import { Panel } from "@/components/ui/panel";
import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { RelatedDrive } from "@/features/drive/components/shortcuts";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContextHelp } from "@/components/ui/context-help";
import { dailyContext } from "@/features/daily/context";
import { SkillArchiveButton, SkillForm } from "@/features/skills/components/forms";
import { listResources, listSessions, readSkill, skillOptions, studyStats } from "@/features/skills/repository";
import { resourceHref, studyTime, skillFilters } from "@/features/skills/domain";
import { RemovalLink } from "@/features/removal/link";
export const metadata: Metadata = { title: "Habilidade" };
export default async function SkillPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const { db, userId, today } = await dailyContext(), { id } = await params, value = await readSkill(db, userId, id);
  if (!value) notFound();
  const page = skillFilters.shape.page.safeParse((await searchParams).page).data ?? 1;
  const [options, sessions, resources, stats] = await Promise.all([skillOptions(db, userId), listSessions(db, userId, id, page), listResources(db, userId, id), studyStats(db, userId, today, id)]);
  const { skill } = value, stat = stats[0], archived = !!skill.archivedAt, path = "/skills/" + id;
  const links = [...options.goals.filter(row => value.goalIds.includes(row.id)).map(row => ({ ...row, href: "/goals/" + row.id })), ...options.habits.filter(row => value.habitIds.includes(row.id)).map(row => ({ ...row, href: "/habits/" + row.id })), ...options.projects.filter(row => value.projectIds.includes(row.id)).map(row => ({ ...row, href: "/projects/" + row.id }))];
  return <><PageHeader><div>{archived && <p className="eyebrow">Arquivada</p>}<h1>{skill.name}</h1></div><ActionLink  href="/skills">Todas as habilidades</ActionLink></PageHeader>
    <Panel className="skill-overview" aria-label="Resumo da habilidade"><div><span>Progresso informado</span><strong>{skill.manualProgress}%</strong><progress aria-label="Progresso informado" max={100} value={skill.manualProgress} /></div><div><span>Tempo estudado</span><strong>{studyTime(Number(stat?.minutes ?? 0))}</strong></div><div><span>Neste mês</span><strong>{studyTime(Number(stat?.monthMinutes ?? 0))}</strong></div><div><span>Sessões</span><strong>{stat?.sessions ?? 0}</strong></div><ContextHelp label="Indicadores de estudo">O progresso é informado por você. O tempo soma sessões já realizadas. Registrar mais de uma sessão no mesmo dia conta como um único dia ativo na sua evolução.</ContextHelp></Panel>
    <div className="daily-grid skill-detail-grid"><div className="stack">
      <Panel><PanelHeader><h2>Plano de aprendizado</h2></PanelHeader>{skill.objective && <p className="skill-copy">{skill.objective}</p>}<dl className="skill-levels"><div><dt>Nível atual</dt><dd>{skill.currentLevel || "—"}</dd></div><div><dt>Nível desejado</dt><dd>{skill.desiredLevel || "—"}</dd></div></dl>{skill.studyPlan && <p className="skill-copy">{skill.studyPlan}</p>}{links.length > 0 && <ul className="linked-list">{links.map(row => <li key={row.href}><ActionLink  href={row.href}>{row.label}</ActionLink></li>)}</ul>}</Panel>
      <Panel><PanelHeader><h2>Sessões de estudo</h2>{!archived && <ActionLink  href={path + "/sessions/new"}>Registrar sessão</ActionLink>}</PanelHeader>{sessions.length ? <ul className="skill-records">{sessions.slice(0, 30).map(session => <li key={session.id}><div><ActionLink  indicator={false} href={path + "/sessions/" + session.id}><time dateTime={session.date}>{session.date.split("-").reverse().join("/")}</time> · {studyTime(session.durationMinutes)}</ActionLink>{session.notes && <p className="skill-copy">{session.notes}</p>}{session.learning && <p className="skill-copy"><strong>Aprendizado: </strong>{session.learning}</p>}</div><RemovalLink kind="study-session" id={session.id} /></li>)}</ul> : <p className="muted">Nenhuma sessão registrada.</p>}<nav className="day-links" aria-label="Páginas de sessões">{page > 1 && <ActionLink indicator={false}  href={path + "?page=" + (page - 1)}>Anterior</ActionLink>}{sessions.length > 30 && <ActionLink indicator={false}  href={path + "?page=" + (page + 1)}>Próxima</ActionLink>}</nav></Panel>
      <Panel><PanelHeader><h2>Materiais</h2>{!archived && <ActionLink  href={path + "/resources/new"}>Adicionar material</ActionLink>}</PanelHeader>{resources.length ? <ul className="skill-records">{resources.map(resource => <li id={"material-" + resource.id} key={resource.id}><div>{resourceHref(resource.url) ? <NativeActionLink  href={resourceHref(resource.url)!} target="_blank" rel="noopener noreferrer">{resource.label} ↗</NativeActionLink> : <span>{resource.label}</span>}{!archived && <Link className="skill-edit-link" href={path + "/resources/" + resource.id}>Editar</Link>}</div><RemovalLink kind="skill-resource" id={resource.id} /></li>)}</ul> : <p className="muted">Nenhum material adicionado.</p>}</Panel>
    </div><Panel className="planning-panel"><h2>Detalhes</h2>{!archived && <details className="skill-details"><summary>Editar habilidade</summary><SkillForm value={value} options={options} /></details>}<SkillArchiveButton id={id} version={skill.version} archived={archived} /><p className="record-management-link"><RemovalLink kind="skill" id={id} /></p></Panel></div><RelatedDrive db={db} userId={userId} kind="skill" id={id} /></>;
}
