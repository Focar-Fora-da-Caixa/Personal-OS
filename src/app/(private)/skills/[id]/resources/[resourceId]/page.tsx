import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { SkillResourceForm } from "@/features/skills/components/forms";
import { readSkill, readResource } from "@/features/skills/repository";
export const metadata: Metadata = { title: "Material de estudo" };
export default async function Editor({ params }: { params: Promise<{ id: string; resourceId: string; }> }) {
 const { db, userId } = await dailyContext(), route = await params, skill = await readSkill(db, userId, route.id);
 if (!skill) notFound();
 const value = await readResource(db, userId, route.id, route.resourceId); if (!value) notFound();
 return <><PageHeader><h1>Editar material</h1><ActionLink  href={"/skills/" + route.id}>Voltar à habilidade</ActionLink></PageHeader><Panel className="skill-workspace">{skill.skill.archivedAt ? <p>Restaure a habilidade para editar.</p> : <SkillResourceForm id={value.id} skillId={route.id} value={value} />}</Panel></>;
}
