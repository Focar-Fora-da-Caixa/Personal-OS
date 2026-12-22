import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { ActionButton } from "@/components/ui/action-button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Plus } from "lucide-react";
import { dailyContext } from "@/features/daily/context";
import { listSkills, studyStats } from "@/features/skills/repository";
import { skillFilters, studyTime } from "@/features/skills/domain";
import { RemovalLink } from "@/features/removal/link";
export const metadata: Metadata = { title: "Habilidades" };
export default async function SkillsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { db, userId, today } = await dailyContext(), raw = await searchParams;
  const parsed = skillFilters.safeParse(raw), filters = parsed.success ? parsed.data : skillFilters.parse({});
  const [rows, stats] = await Promise.all([listSkills(db, userId, filters.q, filters.state, filters.page), studyStats(db, userId, today)]);
  const totals = new Map(stats.map(row => [row.skillId, row]));
  const pageLink = (page: number) => "/skills?" + new URLSearchParams({ q: filters.q, state: filters.state, page: String(page) });
  return <><PageHeader><h1>Habilidades</h1><ActionLink indicator={false}  variant="primary" href="/skills/new"><Plus size={17} aria-hidden="true" />Nova habilidade</ActionLink></PageHeader>
    {!parsed.success && <FormMessage tone="error" role="alert">Confira os filtros.</FormMessage>}
    <form action="/skills" className="skill-search"><Field>Buscar habilidade<Input type="search" name="q" defaultValue={filters.q} maxLength={160} /></Field><Field>Estado<Select name="state" defaultValue={filters.state}><option value="active">Ativas</option><option value="archived">Arquivadas</option><option value="all">Todas</option></Select></Field><ActionButton type="submit">Buscar</ActionButton><ActionLink  href="/skills">Limpar</ActionLink></form>
    <div className="skill-grid">{rows.length ? rows.slice(0, 30).map(skill => { const stat = totals.get(skill.id); return <Panel as="article" className="skill-card" key={skill.id}><GraduationCap size={22} aria-hidden="true" />{skill.archivedAt && <span className="outline-label">Arquivada</span>}<h2><Link href={"/skills/" + skill.id}>{skill.name}</Link></h2><div className="skill-progress-label"><span>Progresso informado</span><strong>{skill.manualProgress}%</strong></div><progress aria-label={"Progresso de " + skill.name} max={100} value={skill.manualProgress} /><p className="muted">{studyTime(Number(stat?.minutes ?? 0))} de estudo · {stat?.sessions ?? 0} sessões</p></Panel>; }) : <EmptyState title={<>Nenhuma habilidade {filters.state === "archived" ? "arquivada" : "neste filtro"}.</>} icon={GraduationCap}><ActionLink  href="/skills/new">Adicionar habilidade</ActionLink></EmptyState>}</div>
    <nav className="day-links" aria-label="Páginas de habilidades">{filters.page > 1 && <ActionLink indicator={false}  href={pageLink(filters.page - 1)}>Anterior</ActionLink>}{rows.length > 30 && <ActionLink indicator={false}  href={pageLink(filters.page + 1)}>Próxima</ActionLink>}</nav><p className="record-management-link"><RemovalLink kind="skill" /></p></>;
}
