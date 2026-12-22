import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { readIdentity } from "@/features/identity/repository";
import { TraitForm } from "@/features/identity/components/forms";
import { RemovalLink } from "@/features/removal/link";
export default async function TraitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { db, userId } = await dailyContext(), data = await readIdentity(db, userId), trait = data.traits.find(row => row.id === id);
  if (!trait) notFound();
  return <><PageHeader><div><p className="eyebrow">Identidade</p><h1>{trait.name}</h1></div><ActionLink  href="/identity">Voltar</ActionLink></PageHeader><Panel><TraitForm data={data} trait={trait} /></Panel><RemovalLink kind="identity-trait" id={id} /></>;
}
