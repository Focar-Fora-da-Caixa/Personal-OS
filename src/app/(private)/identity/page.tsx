import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { readIdentity } from "@/features/identity/repository";
import { TraitCreator, ValueForm } from "@/features/identity/components/forms";
import { ContextHelp } from "@/components/ui/context-help";
export default async function IdentityPage({ searchParams }: { searchParams: Promise<{ goal?: string }> }) {
  const { db, userId } = await dailyContext(), data = await readIdentity(db, userId), query = await searchParams;
  const goal = data.goals.some(row => row.id === query.goal) ? query.goal : undefined;
  return <><PageHeader><div><p className="eyebrow">Minha direção</p><h1>Identidade</h1></div><ActionLink  href="/?view=direction">Ver meu caminho</ActionLink></PageHeader>
    <Panel><PanelHeader><h2>Quem quero ser</h2><ContextHelp label="Identidade">Seus valores dão base às qualidades que você quer cultivar. Ligue cada qualidade a objetivos e hábitos concretos. Isso não mede sua personalidade nem altera o progresso das metas.</ContextHelp></PanelHeader>
      <div className="identity-traits">{data.traits.map(trait => <Link className="identity-trait" key={trait.id} href={`/identity/${trait.id}`}><strong>{trait.name}</strong><span>{trait.practice}</span><small>{data.goalLinks.filter(row => row.traitId === trait.id).length} metas · {data.habitLinks.filter(row => row.traitId === trait.id).length} hábitos</small></Link>)}</div>
      <TraitCreator data={data} defaultGoal={goal} /></Panel>
    <Panel><PanelHeader><h2>Meus valores</h2></PanelHeader>{data.values.map(value => <details className="disclosure" key={value.id}><summary>{value.name}</summary><ValueForm value={value} /></details>)}</Panel></>;
}
