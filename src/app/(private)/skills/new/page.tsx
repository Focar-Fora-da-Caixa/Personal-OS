import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { dailyContext } from "@/features/daily/context";
import { SkillForm } from "@/features/skills/components/forms";
import { skillOptions } from "@/features/skills/repository";
export const metadata: Metadata = { title: "Nova habilidade" };
export default async function NewSkillPage() {
  const { db, userId } = await dailyContext(), options = await skillOptions(db, userId);
  return <><PageHeader><h1>Nova habilidade</h1><ActionLink  href="/skills">Voltar</ActionLink></PageHeader><Panel className="skill-workspace"><SkillForm options={options} /></Panel></>;
}
