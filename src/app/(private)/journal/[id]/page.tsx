import { Panel } from "@/components/ui/panel";
import { ActionGroup } from "@/components/ui/action-group";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { JournalForm, JournalArchiveButton } from "@/features/journal/components/form";
import { journalOptions, readJournal } from "@/features/journal/repository";
import { journalLabels, journalTitle } from "@/features/journal/domain";
import { RemovalLink } from "@/features/removal/link";
export const metadata: Metadata = { title: "Registro · Diário" };
export default async function JournalEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId } = await dailyContext(), { id } = await params, value = await readJournal(db, userId, id);
  if (!value) notFound();
  const options = await journalOptions(db, userId), entry = value.entry;
  return <><PageHeader><div><p className="eyebrow">{journalLabels[entry.kind]}{entry.archivedAt ? " · Arquivado" : ""}</p><h1>{journalTitle(entry)}</h1></div><ActionLink  href="/journal">Voltar ao diário</ActionLink></PageHeader><Panel className="journal-workspace">{entry.archivedAt ? <div className="journal-body">{entry.body}</div> : <JournalForm key={entry.id} value={value} date={entry.date} options={options} />}</Panel>
    <Panel className="journal-context"><h2>Contexto</h2><ActionGroup className="journal-context-links"><ActionLink  href={`/daily?date=${entry.date}`}>Abrir este dia</ActionLink>{entry.areaId && <ActionLink  href={`/journal?area=${entry.areaId}`}>{options.areas.find(row => row.id === entry.areaId)?.name ?? "Área"}</ActionLink>}{options.goals.filter(row => value.goalIds.includes(row.id)).map(row => <ActionLink key={row.id}  href={`/goals/${row.id}`}>{row.title}</ActionLink>)}{options.projects.filter(row => value.projectIds.includes(row.id)).map(row => <ActionLink key={row.id}  href={`/projects/${row.id}`}>{row.title}</ActionLink>)}{options.reviews.filter(row => value.reviewIds.includes(row.id)).map(row => <ActionLink key={row.id}  href={`/reviews/${row.id}`}>Revisão · {row.startsOn.split("-").reverse().join("/")}</ActionLink>)}</ActionGroup></Panel><ActionGroup className="journal-record-actions"><JournalArchiveButton id={id} version={entry.version} archived={!!entry.archivedAt} /><RemovalLink kind="journal" id={id} /></ActionGroup></>;
}
