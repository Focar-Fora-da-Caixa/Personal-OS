import { PageHeader } from "@/components/ui/headings";
import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { SkillResourceForm } from "@/features/skills/components/forms";
import { readSkill } from "@/features/skills/repository";
export const metadata: Metadata = { title: "Novo material" };
export default async function Editor({ params }: { params: Promise<{ id: string;  }> }) {
 const { db, userId } = await dailyContext(), route = await params, skill = await readSkill(db, userId, route.id);
 if (!skill) notFound();
 return <><PageHeader><h1>Registrar material</h1><Link className="text-link" href={"/skills/" + route.id}>Voltar à habilidade</Link></PageHeader><section className="panel skill-workspace">{skill.skill.archivedAt ? <p>Restaure a habilidade para editar.</p> : <SkillResourceForm id={randomUUID()} skillId={route.id} />}</section></>;
}
