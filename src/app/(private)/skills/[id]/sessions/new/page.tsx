import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { StudySessionForm } from "@/features/skills/components/forms";
import { readSkill } from "@/features/skills/repository";
export const metadata: Metadata = { title: "Nova sessão de estudo" };
export default async function Editor({ params }: { params: Promise<{ id: string;  }> }) {
 const { db, userId, today } = await dailyContext(), route = await params, skill = await readSkill(db, userId, route.id);
 if (!skill) notFound();
 return <><PageHeader><h1>Registrar sessão</h1><ActionLink  href={"/skills/" + route.id}>Voltar à habilidade</ActionLink></PageHeader><Panel className="skill-workspace">{skill.skill.archivedAt ? <p>Restaure a habilidade para editar.</p> : <StudySessionForm id={randomUUID()} skillId={route.id} today={today} />}</Panel></>;
}
